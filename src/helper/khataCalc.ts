/**
 * Khata description parser.
 *
 * A line is evaluated in one of two ways:
 *
 * 1. Calculation mode — the line contains a `*` marker. Everything that looks
 *    like an expression at the end of the line is evaluated:
 *
 *      soap *2x50     -> 100
 *      soap 2*50      -> 100
 *      chai *(2+3)x20 -> 100
 *
 * 2. Legacy mode — no `*` on the line. Only standalone integer tokens are
 *    summed, exactly as before, so existing entries keep their totals:
 *
 *      sugar 100      -> 100
 *      lays 3x 150    -> 150   (`3x` is not a bare number, so it is skipped)
 *      sugar100       -> null  (fused with text, ignored)
 */

type Token = { type: "num"; value: number } | { type: "op"; value: string };

/** Characters that may take part in an expression. `x` / `X` mean multiply. */
const EXPR_CHAR = /[\d.\s+\-*/xX()]/;
/** An expression can only begin with one of these. */
const EXPR_START = /[\d.(+\-]/;

const tokenize = (input: string): Token[] | null => {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const char = input[i];

    if (/\s/.test(char)) {
      i++;
      continue;
    }

    if (/[\d.]/.test(char)) {
      let raw = "";
      while (i < input.length && /[\d.]/.test(input[i])) raw += input[i++];
      // reject malformed numbers like "1.2.3" or a lone "."
      if (!/^\d+(\.\d+)?$|^\.\d+$/.test(raw)) return null;
      tokens.push({ type: "num", value: parseFloat(raw) });
      continue;
    }

    if ("+-*/()".includes(char)) {
      tokens.push({ type: "op", value: char });
      i++;
      continue;
    }

    if (char === "x" || char === "X") {
      tokens.push({ type: "op", value: "*" });
      i++;
      continue;
    }

    return null;
  }

  return tokens;
};

/**
 * Recursive descent over:
 *   expr   := term (('+' | '-') term)*
 *   term   := unary (('*' | '/') unary)*
 *   unary  := '-'? primary
 *   primary:= number | '(' expr ')'
 */
const evaluate = (tokens: Token[]): number | null => {
  let pos = 0;

  const peek = () => tokens[pos];

  const eatOp = (...ops: string[]) => {
    const token = peek();
    if (token && token.type === "op" && ops.includes(token.value)) {
      pos++;
      return token.value;
    }
    return null;
  };

  const parsePrimary = (): number | null => {
    const token = peek();
    if (!token) return null;

    if (token.type === "num") {
      pos++;
      return token.value;
    }

    if (eatOp("(")) {
      const inner = parseExpr();
      if (inner === null || !eatOp(")")) return null;
      return inner;
    }

    return null;
  };

  const parseUnary = (): number | null => {
    if (eatOp("-")) {
      const operand = parseUnary();
      return operand === null ? null : -operand;
    }
    if (eatOp("+")) return parseUnary();
    return parsePrimary();
  };

  const parseTerm = (): number | null => {
    let left = parseUnary();
    if (left === null) return null;

    let op: string | null;
    while ((op = eatOp("*", "/"))) {
      const right = parseUnary();
      if (right === null) return null;
      if (op === "/" && right === 0) return null;
      left = op === "*" ? left * right : left / right;
    }
    return left;
  };

  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;

    let op: string | null;
    while ((op = eatOp("+", "-"))) {
      const right = parseTerm();
      if (right === null) return null;
      left = op === "+" ? left + right : left - right;
    }
    return left;
  };

  const result = parseExpr();
  // trailing junk means the whole thing is invalid
  if (result === null || pos !== tokens.length) return null;
  return Number.isFinite(result) ? result : null;
};

const tryEvaluate = (source: string): number | null => {
  const trimmed = source.trim();
  if (!trimmed) return null;
  const tokens = tokenize(trimmed);
  if (!tokens || tokens.length === 0) return null;
  return evaluate(tokens);
};

/**
 * Sum of standalone integer tokens — the original, pre-`*` behaviour. Signs are
 * deliberately not honoured here: a dash in a plain line is a separator
 * (`sugar - 100`) or part of a range (`100-200`). Use `*` to subtract.
 */
const legacyLineTotal = (line: string): number | null => {
  const numbers = line.split(/\s+/).filter((t) => /^\d+$/.test(t));
  if (numbers.length === 0) return null;
  return numbers.reduce((acc, num) => acc + parseInt(num, 10), 0);
};

export type KhataLine = {
  /** The raw line text as typed. */
  text: string;
  /** Computed value for this line, or null when the line has no amount. */
  value: number | null;
  /** True when the line opted into calculation mode with `*`. */
  isCalc: boolean;
  /** True when `*` was used but the expression could not be evaluated. */
  hasError: boolean;
};

export type KhataBreakdown = {
  lines: KhataLine[];
  total: number;
};

/**
 * Grow an expression span outwards from the `*` marker. Expanding left lets
 * `soap 2*50` work, but the span must never start inside a word or `sugar100`
 * would contribute its digits.
 */
const spanAroundMarker = (text: string, marker: number): string => {
  let start = marker;
  while (start > 0 && EXPR_CHAR.test(text[start - 1])) start--;
  // we stopped on a word character, so walk forward out of that word
  while (start < marker && /[A-Za-z0-9]/.test(text[start - 1])) start++;
  return text.slice(start);
};

/** Drop leading/trailing characters that cannot begin or end an expression. */
const trimToExpression = (span: string): string => {
  let out = span.trim();
  while (out.length > 0 && !EXPR_START.test(out[0])) {
    out = out.slice(1).trim();
  }
  while (out.length > 0 && /[+\-*/x X.]/.test(out[out.length - 1])) {
    out = out.slice(0, -1).trim();
  }
  return out;
};

const parseLine = (text: string): KhataLine => {
  const marker = text.indexOf("*");

  if (marker === -1) {
    return {
      text,
      value: legacyLineTotal(text),
      isCalc: false,
      hasError: false,
    };
  }

  const span = spanAroundMarker(text, marker);

  // `soap 2*50` — the span parses as-is, marker doubling as the operator
  const direct = tryEvaluate(span);
  if (direct !== null) {
    return { text, value: direct, isCalc: true, hasError: false };
  }

  // an operator is still waiting for its right-hand side — mid-typing, not wrong
  if (/[+\-*/xX.]$/.test(span.trim())) {
    return { text, value: null, isCalc: true, hasError: false };
  }

  // `soap *2x50` — the marker only flags the line, so trim it away
  const expression = trimToExpression(span);
  const trimmed = tryEvaluate(expression);
  if (trimmed !== null) {
    return { text, value: trimmed, isCalc: true, hasError: false };
  }

  // nothing numeric yet: the line is still being typed, not wrong
  const pending = !/\d/.test(span);
  return { text, value: null, isCalc: true, hasError: !pending };
};

/** Parse a khata description into per-line values plus a grand total. */
export const parseKhata = (value: string): KhataBreakdown => {
  const lines = (value ?? "").split("\n").map(parseLine);
  const total = lines.reduce((acc, line) => acc + (line.value ?? 0), 0);
  return { lines, total };
};

/** Round to at most 2 decimals and drop a trailing `.00`. */
export const formatAmount = (value: number): string => {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
};

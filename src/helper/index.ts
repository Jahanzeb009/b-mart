import { formatAmount, parseKhata } from "./khataCalc";

export * from "./khataCalc";

/**
 * It will extract the amounts from a multiline string and return the sum.
 *
 * Lines containing a `*` are evaluated as expressions (`soap *2x50` -> 100);
 * lines without one keep the original behaviour of summing standalone numeric
 * tokens, skipping values fused with a unit (2kg, 10longbar, etc.).
 * @param value Multiline string with numbers
 * @param cb Callback with sum of numbers
 */
export const calculateTotal = (value: string, cb?: (value: string) => void) => {
    const sum = formatAmount(parseKhata(value).total);
    if (cb) {
        cb(sum)
    } else {
        return sum
    }
}

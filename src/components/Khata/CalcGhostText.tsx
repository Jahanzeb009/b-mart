import { useTheme } from "@react-navigation/native";
import { memo } from "react";
import { Platform, Text } from "react-native";
import {
  INPUT_HORIZONTAL_PADDING,
  INPUT_VERTICAL_PADDING,
} from "../CustomInput";
import { formatAmount, type KhataLine } from "../../helper";
import { FONT } from "@src/theme";

/**
 * Font metrics shared by the description input and its ghost layer. Both must
 * use identical values or the grey results drift away from the typed lines.
 */
export const CALC_FONT = {
  fontFamily: FONT.regular,
  fontSize: 16,
  lineHeight: 24,
  ...Platform.select({ android: { includeFontPadding: false }, default: {} }),
} as const;

/**
 * iOS lays multiline TextInput text out inside a UITextView, which can inset it
 * by a point or two versus a plain Text. If the grey results ever sit slightly
 * off the typed line on a device, nudge them here.
 */
const GHOST_NUDGE = Platform.select({
  ios: { top: 0, left: 0 },
  default: { top: 0, left: 0 },
});

const suffixFor = (line: KhataLine): string | null => {
  if (!line.isCalc) return null;
  if (line.hasError) return "  ?";
  if (line.value === null) return null;
  return `  = ${formatAmount(line.value)}`;
};

/**
 * Draws behind the description TextInput: every line is repeated in fully
 * transparent text so the layout matches character for character, and only the
 * computed result is painted, in a muted colour.
 */
const CalcGhostText = memo(({ lines }: { lines: KhataLine[] }) => {
  const { colors } = useTheme();

  return (
    <Text
      allowFontScaling={false}
      style={[
        CALC_FONT,
        {
          paddingVertical: INPUT_VERTICAL_PADDING,
          // Must match the TextInput exactly, or the two layers wrap at
          // different widths and the results drift mid-line.
          paddingHorizontal: INPUT_HORIZONTAL_PADDING,
          marginTop: GHOST_NUDGE.top,
          marginLeft: GHOST_NUDGE.left,
        },
      ]}
    >
      {lines.map((line, i) => {
        const suffix = suffixFor(line);
        return (
          <Text key={i}>
            {/*
              Spacer must occupy the same glyphs as the input. Android ignores
              `color: "transparent"` on nested Text, which painted a second
              copy of every line over the typed text.
            */}
            <Text style={{ opacity: 0 }}>{line.text || " "}</Text>
            {suffix && (
              <Text
                style={{
                  color: line.hasError
                    ? colors.notification + "99"
                    : colors.text + "66",
                }}
              >
                {suffix}
              </Text>
            )}
            {i < lines.length - 1 ? "\n" : ""}
          </Text>
        );
      })}
    </Text>
  );
});

export default CalcGhostText;

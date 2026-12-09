import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/plus-jakarta-sans";
import { DarkTheme, DefaultTheme } from "@react-navigation/native";
import { Text, TextInput } from "react-native";

/** Brand blue from the reference screens. */
export const BRAND_BLUE = "#3871e0"//"#234e8b";

export const FONT = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extraBold: "PlusJakartaSans_800ExtraBold",
} as const;

const navFonts = {
  regular: {
    fontFamily: FONT.regular,
    fontWeight: "400" as const,
  },
  medium: {
    fontFamily: FONT.medium,
    fontWeight: "400" as const,
  },
  bold: {
    fontFamily: FONT.bold,
    fontWeight: "400" as const,
  },
  heavy: {
    fontFamily: FONT.extraBold,
    fontWeight: "400" as const,
  },
};

export const Light = {
  ...DefaultTheme,
  fonts: navFonts,
  colors: {
    ...DefaultTheme.colors,
    background: "#F3F5F8",
    border: "#E2E6EE",
    card: "#FFFFFF",
    notification: "#ff3b30",
    primary: BRAND_BLUE,
    text: "#10233F",
  },
} satisfies typeof DefaultTheme;

export const Dark = {
  ...DarkTheme,
  fonts: navFonts,
  colors: {
    ...DarkTheme.colors,
    background: "#161B22",
    border: "#334155",
    card: "#222A35",
    notification: "#ff453a",
    primary: BRAND_BLUE,
    text: "#F2F4F8",
  },
} satisfies typeof DarkTheme;

export const useAppFonts = () =>
  useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

let applied = false;

export const applyAppFonts = () => {
  if (applied) return;
  applied = true;
  const base = { fontFamily: FONT.regular };
  const TextComp = Text as typeof Text & {
    defaultProps?: { style?: unknown };
  };
  TextComp.defaultProps = TextComp.defaultProps ?? {};
  TextComp.defaultProps.style = [base, TextComp.defaultProps.style];
  const Input = TextInput as typeof TextInput & {
    defaultProps?: { style?: unknown };
  };
  Input.defaultProps = Input.defaultProps ?? {};
  Input.defaultProps.style = [base, Input.defaultProps.style];
};

import type { ComponentProps } from "react";
import type { Stack } from "expo-router";
import { FONT } from "@src/theme";

/** Header options shared by the stack inside each tab. */
export const tabStackOptions: ComponentProps<typeof Stack>["screenOptions"] = {
  headerTitleAlign: "center",
  headerShadowVisible: false,
  headerTitleStyle: { fontFamily: FONT.semibold },
  animation: "none",
};

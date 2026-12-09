import React from "react";
import { config } from "./config";
import { StyleSheet, View, ViewProps } from "react-native";
import { OverlayProvider } from "@gluestack-ui/core/overlay/creator";
import { ToastProvider } from "@gluestack-ui/core/toast/creator";
import { useColorScheme } from "nativewind";

export type ModeType = "light" | "dark" | "system";

export function GluestackUIProvider({
  mode = "system",
  ...props
}: {
  mode?: ModeType;
  children?: React.ReactNode;
  style?: ViewProps["style"];
}) {
  const { colorScheme } = useColorScheme();
  const resolvedScheme =
    (mode === "system" ? colorScheme : mode) === "dark" ? "dark" : "light";

  return (
    <View
      style={StyleSheet.flatten([
        config[resolvedScheme],
        { flex: 1, height: "100%", width: "100%" },
        props.style,
      ])}
    >
      <OverlayProvider>
        <ToastProvider>{props.children}</ToastProvider>
      </OverlayProvider>
    </View>
  );
}

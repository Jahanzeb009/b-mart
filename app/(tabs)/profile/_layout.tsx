import { Stack } from "expo-router";
import { FONT } from "@src/theme";

export default function ProfileStack() {
  return (
    <Stack
      screenOptions={{
        headerTitleAlign: "center",
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: FONT.semibold },
        animation: "none",
      }}
    />
  );
}

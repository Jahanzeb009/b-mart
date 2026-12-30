import { Stack } from "expo-router";
import { Platform, View } from "react-native";
import { FONT, useTheme } from "@src/theme";
import LoadingIndicator from "../components/LoadingIndicator";

export const StackNavigator = ({
  isDark,
  authReady,
}: {
  isDark: boolean;
  authReady: boolean;
}) => {
  const { colors } = useTheme();

  if (!authReady) {
    return (
      <View
        className="flex-1 justify-center items-center"
        style={{ backgroundColor: colors.background }}
      >
        <LoadingIndicator />
      </View>
    );
  }
  return (
    <Stack
      screenOptions={{
        ...(Platform.OS === "android"
          ? {
              statusBarStyle: isDark ? "light" : "dark",
            }
          : {}),
        headerBackTitle: "Back",
        headerTitleStyle: {
          fontFamily: FONT.semibold,
        },
        animation: "fade_from_bottom",
        animationDuration: 280,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="(product)/add" />
      <Stack.Screen
        name="(product)/details"
        options={{
          headerTransparent: Platform.OS !== "web",
          title: "Product Details",
        }}
      />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="download-photos" options={{ headerShown: false }} />
    </Stack>
  );
};

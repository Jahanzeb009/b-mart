import { ThemeProvider } from "expo-router/react-navigation";
import { router, useSegments } from "expo-router";
import { SplashScreen } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import "react-native-reanimated";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { useColorScheme } from "nativewind";
import { StatusBar } from "expo-status-bar";

import { GluestackUIProvider } from "@components/ui/gluestack-ui-provider";
import "@/global.css";
import { Session } from "@supabase/supabase-js";
import { ensureSession, supabase } from "@src/network/supabase";
import { registerDeviceToken, subscribeToTokenRefresh } from "@src/network/fcm";
import { needsPhotoDownload } from "@src/helper/productImages";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Sheets } from "@/src/sheets";
import { StackNavigator } from "@/src/navigation";
import { applyAppFonts, Dark, Light, useAppFonts } from "@src/theme";
import { AppDock } from "@src/dock";

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from "expo-router";

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  initialRouteName: "(tabs)",
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const RootLayout = () => {
  const [fontsLoaded] = useAppFonts();
  const { colorScheme, setColorScheme } = useColorScheme();

  useEffect(() => {
    if (fontsLoaded) applyAppFonts();
  }, [fontsLoaded]);

  // NativeWind v4.2.7: "system" follows the OS and already re-reads
  // Appearance on AppState active (filters RN 0.82 "unspecified").
  // Do not pass light/dark here — that pins Appearance and breaks resume.
  useEffect(() => {
    setColorScheme("system");
  }, [setColorScheme]);

  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const segments = useSegments();
  /** Signed in before the app kept photos on the phone, or quit half way. */
  const photosPending = useRef(false);

  useEffect(() => {
    if (authReady && fontsLoaded) SplashScreen.hideAsync();
  }, [authReady, fontsLoaded]);

  useEffect(() => {
    let mounted = true;

    // getSession() returns a cached access token even after it expired.
    // Refresh first so child screens never hit PostgREST / realtime with a dead JWT.
    Promise.all([ensureSession(true), needsPhotoDownload()]).then(
      ([next, needsPhotos]) => {
        if (!mounted) return;
        photosPending.current = !!next && needsPhotos;
        setSession(next);
        setAuthReady(true);
      },
    );

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!mounted) return;
        if (
          event === "INITIAL_SESSION" ||
          event === "TOKEN_REFRESHED" ||
          event === "SIGNED_IN" ||
          event === "SIGNED_OUT" ||
          event === "USER_UPDATED"
        ) {
          if (event === "INITIAL_SESSION") return;
          setSession(nextSession);
        }
      },
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !fontsLoaded) return;
    const onLoginScreen = segments[0] === "login";
    if (!session && !onLoginScreen) {
      router.replace("/login");
    } else if (session && (onLoginScreen || photosPending.current)) {
      photosPending.current = false;
      router.replace(Platform.OS === "web" ? "/" : "/download-photos");
    }
  }, [authReady, fontsLoaded, session, segments]);

  useEffect(() => {
    const userId = session?.user.id;
    // console.log(session?.access_token);
    // console.log({userId})
    if (!userId) return;
    registerDeviceToken(userId);
    const unsubscribe = subscribeToTokenRefresh(userId);
    return () => unsubscribe();
  }, [session?.user.id]);

  const isDark = colorScheme === "dark";
  const rootStyle = {
    flex: 1,
    backgroundColor: isDark ? Dark.colors.background : Light.colors.background,
  };

  return (
    <SafeAreaProvider style={rootStyle}>
      <StatusBar style="auto" />
      <GluestackUIProvider mode="system">
        <KeyboardProvider>
          <GestureHandlerRootView style={rootStyle}>
            <ThemeProvider value={isDark ? Dark : Light}>
              <StackNavigator isDark={isDark} authReady={authReady} />
              <AppDock />
              <Sheets />
            </ThemeProvider>
          </GestureHandlerRootView>
        </KeyboardProvider>
      </GluestackUIProvider>
    </SafeAreaProvider>
  );
};

export default RootLayout;

import "react-native-url-polyfill/auto";
// import "expo-sqlite/localStorage/install";
import { createClient, type Session } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Platform } from "react-native";

const supabaseUrl = "https://kxoqjrcymnxaizrpsaox.supabase.co";
const supabasePublishableKey = "sb_publishable_mAZKQzUndc294ghhijmG_A_EbtPyJT0";

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    ...(Platform.OS !== "web" ? { storage: AsyncStorage } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

const REFRESH_SKEW_MS = 30_000;

let inFlight: Promise<Session | null> | null = null;

const isJwtExpired = (accessToken: string, skewMs = REFRESH_SKEW_MS) => {
  try {
    const payload = accessToken.split(".")[1];
    if (!payload) return true;
    const json = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    );
    return typeof json.exp !== "number" || json.exp * 1000 - Date.now() < skewMs;
  } catch {
    return true;
  }
};

const isInvalidRefresh = (message?: string) =>
  !!message &&
  /refresh_token|invalid.*(jwt|token)|session.*not.*found/i.test(message);

/**
 * Returns a live session. `getSession()` only reads storage and will hand back
 * an expired access token — PostgREST then fails with PGRST303 / InvalidJWTToken.
 * Always refresh when `force` is set (app start / foreground) or when the JWT
 * `exp` claim is already past.
 */
const refreshNow = async (): Promise<Session | null> => {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.refresh_token) return null;

  const expired = isJwtExpired(session.access_token);

  const { data, error } = await supabase.auth.refreshSession({
    refresh_token: session.refresh_token,
  });
  if (error || !data.session) {
    console.log("[auth] refreshSession failed", error?.message);
    if (expired && isInvalidRefresh(error?.message)) {
      await supabase.auth.signOut({ scope: "local" });
      return null;
    }
    return expired ? null : session;
  }
  return data.session;
};

export const ensureSession = (force = false): Promise<Session | null> => {
  const start = () => {
    const p = refreshNow().finally(() => {
      if (inFlight === p) inFlight = null;
    });
    inFlight = p;
    return p;
  };

  if (inFlight) {
    if (!force) return inFlight;
    return inFlight.then((session) => {
      if (session && !isJwtExpired(session.access_token)) return session;
      return start();
    });
  }

  if (!force) {
    return (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.refresh_token) return null;
      if (!isJwtExpired(session.access_token)) return session;
      return start();
    })();
  }

  return start();
};

if (Platform.OS !== "web") {
  const onAppState = (state: string) => {
    if (state === "active") {
      supabase.auth.startAutoRefresh();
      void ensureSession(true);
    } else {
      supabase.auth.stopAutoRefresh();
    }
  };
  onAppState(AppState.currentState);
  AppState.addEventListener("change", onAppState);
}

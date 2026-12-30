import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "settings:khataUndoDelaySec";

export const KHATA_UNDO_MIN_SEC = 1;
export const KHATA_UNDO_MAX_SEC = 60;
export const KHATA_UNDO_STEP_SEC = 5;
export const KHATA_UNDO_DEFAULT_SEC = 15;

const clampStep = (value: number) => {
  const stepped =
    Math.round(value / KHATA_UNDO_STEP_SEC) * KHATA_UNDO_STEP_SEC;
  return Math.min(
    KHATA_UNDO_MAX_SEC,
    Math.max(KHATA_UNDO_MIN_SEC, stepped),
  );
};

// Shared by every screen: the Khata tab stays mounted, so it has to hear about
// a change made in Profile.
let current = KHATA_UNDO_DEFAULT_SEC;
let loaded = false;
const listeners = new Set<() => void>();

const update = (next: number) => {
  current = next;
  listeners.forEach((listener) => listener());
};

const load = async () => {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = Number.parseInt(raw ?? "", 10);
    // Don't undo a change made while this was loading.
    if (Number.isFinite(parsed) && current === KHATA_UNDO_DEFAULT_SEC)
      update(clampStep(parsed));
  } catch (e) {
    console.log("khata undo delay load error -> ", e);
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  void load();
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Saves on every step, because the Expo UI slider has no `onSlidingComplete`.
 */
const setDelaySeconds = (value: number) => {
  const next = clampStep(value);
  if (next === current) return;
  update(next);
  AsyncStorage.setItem(STORAGE_KEY, String(next)).catch((e) =>
    console.log("khata undo delay save error -> ", e),
  );
};

export const useKhataUndoDelay = () => {
  const seconds = useSyncExternalStore(
    subscribe,
    () => current,
    () => KHATA_UNDO_DEFAULT_SEC,
  );

  return { seconds, delayMs: seconds * 1000, setDelaySeconds };
};

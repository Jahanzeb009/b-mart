import { useCallback } from "react";
import { useFocusEffect } from "expo-router";

/** Slightly longer than the dock's tab animation. */
const SYNC_DELAY_MS = 400;

/**
 * Syncs each time the screen gains focus, just after the tab switch settles:
 * a sync re-renders the whole list, which would compete with the animation.
 */
export const useSyncOnFocus = (sync: () => unknown) => {
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(sync, SYNC_DELAY_MS);
      return () => clearTimeout(timer);
    }, [sync]),
  );
};

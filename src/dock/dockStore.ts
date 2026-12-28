import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type DockTab = "home" | "khata" | "profile";
export type DockMode = "hidden" | "full" | "fab" | "tabs-only";

type DockState = {
  mode: DockMode;
  active: DockTab | null;
  onPlus?: () => void;
};

export const DOCK_BAR_HEIGHT = 64;

export const dockBottomPadding = (insetBottom: number) =>
  Math.max(insetBottom, 10) + 6;

/**
 * Lives outside React so that only `AppDock` re-renders when it changes. In a
 * context, every tab press re-rendered all three tab screens and their lists.
 */
const HIDDEN: DockState = { mode: "hidden", active: null };
let state = HIDDEN;
let owner = 0;
const listeners = new Set<() => void>();

const setState = (next: DockState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

/**
 * Claims the dock for a screen and returns its release. Releasing hides the
 * dock unless another screen has claimed it, whether before or just after:
 * the order of blur and focus isn't guaranteed.
 */
const claim = (next: DockState) => {
  const id = ++owner;
  setState(next);
  return () => {
    queueMicrotask(() => {
      if (owner === id) setState(HIDDEN);
    });
  };
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Sets how the dock looks while this screen is focused. Returns the height it
 * covers at the bottom of the screen, for list padding.
 */
export const useAppDock = ({
  mode,
  active,
  onPlus,
}: {
  mode: DockMode;
  active?: DockTab;
  onPlus?: () => void;
}) => {
  const inset = useSafeAreaInsets();
  const plusRef = useRef(onPlus);
  useEffect(() => {
    plusRef.current = onPlus;
  });

  useFocusEffect(
    useCallback(() => {
      return claim({
        mode,
        active: active ?? null,
        onPlus: () => plusRef.current?.(),
      });
    }, [mode, active]),
  );

  return {
    height:
      mode === "hidden" ? 0 : DOCK_BAR_HEIGHT + dockBottomPadding(inset.bottom),
  };
};

/** For the overlay only. Screens should use `useAppDock`. */
export const useDockState = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => HIDDEN,
  );

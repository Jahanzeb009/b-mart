import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useFocusEffect } from "expo-router";

export type DockTab = "home" | "khata" | "profile";
export type DockMode = "hidden" | "full" | "fab" | "tabs-only";

type DockState = {
  mode: DockMode;
  active: DockTab | null;
  onPlus?: () => void;
};

type DockContextValue = DockState & {
  height: number;
  setHeight: (height: number) => void;
  apply: (next: DockState) => void;
  release: () => void;
};

const DEFAULT: DockState = {
  mode: "hidden",
  active: null,
  onPlus: undefined,
};

const DockContext = createContext<DockContextValue | null>(null);

export const AppDockProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<DockState>(DEFAULT);
  const [height, setHeight] = useState(0);
  const owner = useRef(0);

  const apply = useCallback((next: DockState) => {
    owner.current += 1;
    setState(next);
  }, []);

  const release = useCallback(() => {
    const id = owner.current;
    queueMicrotask(() => {
      if (owner.current === id) setState(DEFAULT);
    });
  }, []);

  const value = useMemo(
    () => ({ ...state, height, setHeight, apply, release }),
    [state, height, apply, release],
  );

  return <DockContext.Provider value={value}>{children}</DockContext.Provider>;
};

const useDock = () => {
  const ctx = useContext(DockContext);
  if (!ctx) {
    throw new Error("useAppDock must be used inside AppDockProvider");
  }
  return ctx;
};

export const useAppDock = ({
  mode,
  active,
  onPlus,
}: {
  mode: DockMode;
  active?: DockTab;
  onPlus?: () => void;
}) => {
  const { height, apply, release } = useDock();
  const plusRef = useRef(onPlus);
  plusRef.current = onPlus;

  useFocusEffect(
    useCallback(() => {
      apply({
        mode,
        active: active ?? null,
        onPlus: () => plusRef.current?.(),
      });
      return () => release();
    }, [mode, active, apply, release]),
  );

  return { height };
};

/** For the overlay only — screens should use `useAppDock`. */
export const useAppDockState = useDock;

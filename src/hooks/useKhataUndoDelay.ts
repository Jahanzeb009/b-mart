import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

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

export const useKhataUndoDelay = () => {
  const [seconds, setSeconds] = useState(KHATA_UNDO_DEFAULT_SEC);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw == null) return;
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed)) setSeconds(clampStep(parsed));
    });
  }, []);

  const setDelaySeconds = useCallback((value: number, persist = true) => {
    const next = clampStep(value);
    setSeconds(next);
    if (persist) void AsyncStorage.setItem(STORAGE_KEY, String(next));
  }, []);

  return {
    seconds,
    delayMs: seconds * 1000,
    setDelaySeconds,
  };
};

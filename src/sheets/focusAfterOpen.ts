import {
  AppState,
  codegenNativeCommands,
  Platform,
  type TextInputInstance,
} from "react-native";

/**
 * iOS and web focus the input themselves as it appears. Android can't: the
 * input attaches before the sheet's window has focus, and the system rejects
 * the keyboard until then.
 */
export const AUTO_FOCUS_ON_OPEN = Platform.OS !== "android";

/**
 * `input.focus()` does nothing once JS thinks the input is focused; this always
 * asks. Android only: the helper doesn't exist on web.
 */
const NativeInput =
  Platform.OS === "android"
    ? codegenNativeCommands<{ focus: (ref: any) => void }>({
        supportedCommands: ["focus"],
      })
    : null;

const RETRY_MS = 30;
const MAX_RETRIES = 12;

/**
 * Android: opens the keyboard together with the sheet. The main window losing
 * focus (the AppState `blur` event) means the sheet's window is about to get
 * it, so ask from then on until the system accepts. Asking again while the
 * keyboard is already opening has no effect. Returns a cleanup for `useEffect`.
 */
export const focusAfterOpen = (
  getInput: () => TextInputInstance | null | undefined,
) => {
  if (AUTO_FOCUS_ON_OPEN) return;

  let retry: ReturnType<typeof setInterval> | undefined;
  let retries = 0;

  const start = () => {
    subscription.remove();
    clearTimeout(fallback);
    getInput()?.focus();
    retry = setInterval(() => {
      const input = getInput();
      // Stop if the user has already moved to another field.
      if (!input?.isFocused() || ++retries > MAX_RETRIES) {
        clearInterval(retry);
        return;
      }
      NativeInput?.focus(input);
    }, RETRY_MS);
  };

  const subscription = AppState.addEventListener("blur", start);
  // No `blur` comes if a menu had focus before the sheet did.
  const fallback = setTimeout(start, 150);

  return () => {
    subscription.remove();
    clearTimeout(fallback);
    clearInterval(retry);
  };
};

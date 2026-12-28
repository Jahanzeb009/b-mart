import {
  codegenNativeCommands,
  Platform,
  type TextInputInstance,
} from "react-native";

/**
 * iOS and web focus the input themselves as it appears. On Android the form may
 * be mounted long before it is shown, so it asks when it opens instead.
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
 * Android: focuses an input as its sheet opens. The first request is enough for
 * a form that was already mounted. It is rejected if the input has only just
 * mounted, or if a closing menu still has window focus, so keep asking for a
 * moment. Asking again while the keyboard is already opening has no effect.
 * Returns a cleanup for the effect.
 */
export const focusOnOpen = (
  getInput: () => TextInputInstance | null | undefined,
) => {
  let retries = 0;
  getInput()?.focus();
  const retry = setInterval(() => {
    const input = getInput();
    // Stop if the user has already moved to another field.
    if (!input?.isFocused() || ++retries > MAX_RETRIES) {
      clearInterval(retry);
      return;
    }
    NativeInput?.focus(input);
  }, RETRY_MS);

  return () => clearInterval(retry);
};

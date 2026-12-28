import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BackHandler,
  Keyboard,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useKeyboardContext } from "react-native-keyboard-controller";
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useTheme } from "@src/theme";
import { beginClose, finishSheet, type SheetRequest } from "./SheetManager";

const OPEN = { duration: 280, easing: Easing.bezier(0.23, 1, 0.32, 1) };
const CLOSE = { duration: 220, easing: Easing.bezier(0.4, 0, 1, 1) };
const SCRIM_OPACITY = 0.32;

/** How long to wait for the keyboard before the sheet opens without it. */
const KEYBOARD_WAIT_MS = 100;

/** Height of the strip at the top of the sheet that can be dragged. */
const DRAG_AREA = 60;
const DISMISS_VELOCITY = 800;
const DISMISS_FRACTION = 0.3;

type Phase = "closed" | "opening" | "following" | "open" | "closing";

type Props = {
  /** The request to show, or `null` to stay hidden below the screen. */
  request: SheetRequest | null;
  children: (close: (result?: unknown) => void) => ReactNode;
};

/**
 * Android only. A bottom sheet in the app's own window, for sheets with text
 * fields. The native sheet opens a window of its own, and Android refuses the
 * keyboard until that window has focus, so the keyboard always came second.
 * Here it can be asked for at once, and the sheet rises with it.
 *
 * It can stay mounted while hidden, so its content is ready before the tap.
 */
export const KeyboardSheet = ({ request, children }: Props) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  // `height` is negative while the keyboard is up, and leaves out the
  // navigation bar.
  const { reanimated: keyboard } = useKeyboardContext();

  const phase = useSharedValue<Phase>("closed");
  const open = useSharedValue(0);
  const drag = useSharedValue(0);
  const sheetHeight = useSharedValue(windowHeight);

  const isOpen = !!request;
  const latest = useRef(request);
  // On its way out the sheet lets touches through to the screen behind it.
  const [closing, setClosing] = useState<SheetRequest | null>(null);
  const isTouchable = isOpen && closing !== request;

  useLayoutEffect(() => {
    latest.current = request;
    if (!request) return;
    const keyboardIsUp = keyboard.progress.get() === 1;
    drag.set(0);
    phase.set("opening");
    // Replaced by the keyboard's own movement if that starts in time.
    open.set(
      withDelay(keyboardIsUp ? 0 : KEYBOARD_WAIT_MS, withTiming(1, OPEN)),
    );
  }, [request, keyboard, drag, open, phase]);

  useAnimatedReaction(
    () => keyboard.progress.get(),
    (progress, previous) => {
      if (previous === null || progress === previous) return;
      const rising = progress > previous;

      if (phase.get() === "opening" && rising) {
        phase.set(open.get() === 0 ? "following" : "open");
      }
      if (phase.get() !== "following") return;

      if (rising) {
        open.set(Math.max(open.get(), progress));
        if (progress >= 1) phase.set("open");
      } else {
        // The keyboard was sent away halfway: finish without it.
        phase.set("open");
        open.set(withTiming(1, OPEN));
      }
    },
  );

  // Reads the request here: passing it through the UI thread would copy it.
  const finish = () => {
    phase.set("closed");
    if (latest.current?.closing) finishSheet(latest.current);
  };

  const close = (result?: unknown) => {
    // A save can finish after the sheet was dismissed, or even reopened.
    if (!request || request.closing || latest.current !== request) return;
    beginClose(request, result);
    setClosing(request);
    phase.set("closing");
    open.set(
      withTiming(0, CLOSE, (finished) => {
        if (finished) scheduleOnRN(finish);
      }),
    );
    Keyboard.dismiss();
  };

  // The keyboard's own Next key still works while it slides away, and would
  // bring it back with no sheet above it.
  const onFocusCapture = () => {
    if (!latest.current || latest.current.closing) Keyboard.dismiss();
  };

  const latestClose = useRef(close);
  useLayoutEffect(() => {
    latestClose.current = close;
  });
  const dismiss = () => latestClose.current();

  useEffect(() => {
    if (!isOpen) return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        latestClose.current();
        return true;
      },
    );
    return () => subscription.remove();
  }, [isOpen]);

  // Limited to the top strip so it never competes with the scrolling fields.
  const pan = Gesture.Pan()
    .enabled(isOpen)
    .hitSlop({ top: 0, height: DRAG_AREA })
    .activeOffsetY(8)
    .failOffsetX([-20, 20])
    .onUpdate((event) => {
      drag.set(Math.max(0, event.translationY));
    })
    .onEnd((event, success) => {
      const far = drag.get() > sheetHeight.get() * DISMISS_FRACTION;
      if (success && (far || event.velocityY > DISMISS_VELOCITY)) {
        scheduleOnRN(dismiss);
      } else {
        drag.set(withTiming(0, OPEN));
      }
    });

  const sheetStyle = useAnimatedStyle(() => {
    const shown = open.get();
    // While hidden, ignore the keyboard: it may be up for another screen.
    const lift = shown > 0 ? keyboard.height.get() : 0;
    return {
      opacity: shown > 0 ? 1 : 0,
      transform: [
        { translateY: (1 - shown) * sheetHeight.get() + drag.get() + lift },
      ],
    };
  });

  const scrimStyle = useAnimatedStyle(() => ({
    opacity:
      open.get() *
      SCRIM_OPACITY *
      Math.max(0, 1 - drag.get() / sheetHeight.get()),
  }));

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={isTouchable ? "auto" : "none"}
      importantForAccessibility={isOpen ? "yes" : "no-hide-descendants"}
      accessibilityViewIsModal={isOpen}
      onFocusCapture={onFocusCapture}
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={dismiss}
        />
      </Animated.View>

      <GestureDetector gesture={pan}>
        <Animated.View
          onLayout={({ nativeEvent }) => {
            sheetHeight.set(nativeEvent.layout.height);
          }}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderTopWidth: 2,
              borderRightWidth: 1.5,
              borderLeftWidth: 1.5,
              borderColor: colors.border,
              paddingBottom: insets.bottom,
            },
            sheetStyle,
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.text }]} />
          {children(close)}
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

// Matches the native sheet, with less space around the handle so that a long
// form still clears the status bar.
const styles = StyleSheet.create({
  scrim: { backgroundColor: "#000" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  handle: {
    alignSelf: "center",
    width: 32,
    height: 4,
    borderRadius: 2,
    marginVertical: 12,
    opacity: 0.4,
  },
});

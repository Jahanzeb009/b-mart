import { useCallback, useEffect, useRef } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  FileText,
  House,
  Plus,
  User,
  type LucideIcon,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useTheme } from "@src/theme";
import {
  DOCK_BAR_HEIGHT,
  dockBottomPadding,
  useDockState,
  type DockTab,
} from "./dockStore";

const TABS: {
  key: DockTab;
  href: "/" | "/khata" | "/profile";
  label: string;
  icon: LucideIcon;
}[] = [
  { key: "home", href: "/", label: "Home", icon: House },
  { key: "khata", href: "/khata", label: "Khata", icon: FileText },
  { key: "profile", href: "/profile", label: "Profile", icon: User },
];

const SIDE_MARGIN = 16;
const PLUS_GAP = 12;
const CAPSULE_PADDING = 8;
const CAPSULE_BORDER = 1;
const PILL_HEIGHT = 48;
const HIDE_OFFSET = 28;

// Every animation below only touches transform and opacity, and Reanimated
// drops them all when the system's reduced-motion setting is on.
const PILL_SPRING = { duration: 340, dampingRatio: 0.86 };
const SHOW = { duration: 240, easing: Easing.bezier(0.23, 1, 0.32, 1) };
const PRESS = { duration: 110 };

/** How long a tapped tab may take to focus before the pill trusts the store. */
const NAVIGATION_TIMEOUT_MS = 1000;

const AnimatedTab = ({
  index,
  tab,
  width,
  pill,
  selected,
  onSelect,
}: {
  index: number;
  tab: (typeof TABS)[number];
  width: number;
  pill: SharedValue<number>;
  selected: boolean;
  onSelect: (index: number) => void;
}) => {
  const { colors } = useTheme();
  const pressed = useSharedValue(0);
  const Icon = tab.icon;

  // Runs on the UI thread, so the pill moves on release even while JS is busy
  // rendering the next screen.
  const tap = Gesture.Tap()
    .maxDuration(10_000)
    .onBegin(() => {
      pressed.set(withTiming(1, PRESS));
    })
    .onEnd((_event, success) => {
      if (!success) return;
      pill.set(withSpring(index, PILL_SPRING));
      scheduleOnRN(onSelect, index);
    })
    .onFinalize(() => {
      pressed.set(withTiming(0, PRESS));
    });

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pressed.get(), [0, 1], [1, 0.86]) }],
  }));
  // The two icon layers cross-fade as the pill passes underneath.
  const activeStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(pill.get() - index)),
  }));
  const idleStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.abs(pill.get() - index)),
  }));

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        accessible
        accessibilityRole="tab"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected }}
        accessibilityActions={[{ name: "activate" }]}
        onAccessibilityAction={() => onSelect(index)}
        style={[styles.slot, { width }]}
      >
        <Animated.View style={iconStyle}>
          <Animated.View style={idleStyle}>
            <Icon size={22} color={colors.text + "99"} strokeWidth={2} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, activeStyle]}>
            <Icon size={22} color="#fff" strokeWidth={2.4} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
};

export const AppDock = () => {
  const { mode, active, onPlus } = useDockState();
  const { colors } = useTheme();
  const inset = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const shown = mode !== "hidden";
  const showBar = mode === "full" || mode === "tabs-only";
  const showPlus = mode === "full" || mode === "fab";

  // The capsule keeps one width and slides to the centre when the plus button
  // is away. Resizing it would mean a layout pass on every frame.
  const plusSpace = DOCK_BAR_HEIGHT + PLUS_GAP;
  const capsuleWidth = Math.max(0, windowWidth - SIDE_MARGIN * 2 - plusSpace);
  const slotWidth =
    Math.max(0, capsuleWidth - (CAPSULE_PADDING + CAPSULE_BORDER) * 2) /
    TABS.length;

  const activeIndex = TABS.findIndex((tab) => tab.key === active);
  const pill = useSharedValue(Math.max(0, activeIndex));
  const visible = useSharedValue(shown ? 1 : 0);
  const bar = useSharedValue(showBar ? 1 : 0);
  const plus = useSharedValue(showPlus ? 1 : 0);
  const plusPressed = useSharedValue(0);

  // Tab the user tapped last, until its screen focuses. With quick taps the
  // screens in between focus too, and must not pull the pill back.
  const pending = useRef<number | null>(null);
  const pendingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const activeIndexRef = useRef(activeIndex);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
    // No active tab means a screen outside the tabs is open. Keep the pill.
    if (activeIndex < 0) return;
    if (pending.current !== null) {
      if (pending.current === activeIndex) pending.current = null;
      return;
    }
    pill.set(withSpring(activeIndex, PILL_SPRING));
  }, [activeIndex, pill]);

  useEffect(() => () => clearTimeout(pendingTimer.current), []);

  useEffect(() => {
    // While hiding, leave the bar and plus as they are: they fade as one.
    visible.set(withTiming(shown ? 1 : 0, SHOW));
    if (!shown) return;
    bar.set(withTiming(showBar ? 1 : 0, SHOW));
    plus.set(withTiming(showPlus ? 1 : 0, SHOW));
  }, [shown, showBar, showPlus, visible, bar, plus]);

  const onSelect = useCallback(
    (index: number) => {
      if (index === activeIndexRef.current && pending.current === null) return;
      Haptics.selectionAsync();
      pending.current = index;
      clearTimeout(pendingTimer.current);
      pendingTimer.current = setTimeout(() => {
        if (pending.current === null) return;
        pending.current = null;
        if (activeIndexRef.current >= 0) {
          pill.set(withSpring(activeIndexRef.current, PILL_SPRING));
        }
      }, NAVIGATION_TIMEOUT_MS);
      router.navigate(TABS[index].href);
    },
    [pill],
  );

  const pressPlus = () => {
    Haptics.selectionAsync();
    onPlus?.();
  };

  const plusTap = Gesture.Tap()
    .maxDuration(10_000)
    .onBegin(() => {
      plusPressed.set(withTiming(1, PRESS));
    })
    .onEnd((_event, success) => {
      if (success) scheduleOnRN(pressPlus);
    })
    .onFinalize(() => {
      plusPressed.set(withTiming(0, PRESS));
    });

  const wrapStyle = useAnimatedStyle(() => ({
    opacity: visible.get(),
    transform: [{ translateY: (1 - visible.get()) * HIDE_OFFSET }],
  }));

  const capsuleStyle = useAnimatedStyle(() => ({
    opacity: bar.get(),
    transform: [{ translateX: ((1 - plus.get()) * plusSpace) / 2 }],
  }));

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pill.get() * slotWidth }],
  }));

  const plusStyle = useAnimatedStyle(() => ({
    opacity: plus.get(),
    transform: [
      {
        scale:
          interpolate(plus.get(), [0, 1], [0.5, 1]) *
          interpolate(plusPressed.get(), [0, 1], [1, 0.92]),
      },
    ],
  }));

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View
        pointerEvents={shown ? "box-none" : "none"}
        accessibilityElementsHidden={!shown}
        importantForAccessibility={shown ? "auto" : "no-hide-descendants"}
        style={[
          styles.wrap,
          { paddingBottom: dockBottomPadding(inset.bottom) },
          wrapStyle,
        ]}
      >
        <Animated.View
          pointerEvents={showBar ? "auto" : "none"}
          accessibilityRole="tablist"
          style={[
            styles.capsule,
            {
              width: capsuleWidth,
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
            capsuleStyle,
          ]}
        >
          <Animated.View
            style={[
              styles.pill,
              { width: slotWidth, backgroundColor: colors.primary },
              pillStyle,
            ]}
          />
          {TABS.map((tab, index) => (
            <AnimatedTab
              key={tab.key}
              index={index}
              tab={tab}
              width={slotWidth}
              pill={pill}
              selected={index === activeIndex}
              onSelect={onSelect}
            />
          ))}
        </Animated.View>

        <GestureDetector gesture={plusTap}>
          <Animated.View
            pointerEvents={showPlus ? "auto" : "none"}
            accessible={showPlus}
            accessibilityRole="button"
            accessibilityLabel="Add"
            accessibilityActions={[{ name: "activate" }]}
            onAccessibilityAction={pressPlus}
            style={[
              styles.plus,
              { backgroundColor: colors.primary },
              plusStyle,
            ]}
          >
            <Plus size={28} color="#fff" strokeWidth={2.4} />
          </Animated.View>
        </GestureDetector>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: SIDE_MARGIN,
    right: SIDE_MARGIN,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  capsule: {
    flexDirection: "row",
    alignItems: "center",
    height: DOCK_BAR_HEIGHT,
    borderRadius: DOCK_BAR_HEIGHT / 2,
    borderWidth: CAPSULE_BORDER,
    paddingHorizontal: CAPSULE_PADDING,
  },
  pill: {
    position: "absolute",
    left: CAPSULE_PADDING,
    top: (DOCK_BAR_HEIGHT - CAPSULE_BORDER * 2 - PILL_HEIGHT) / 2,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
  },
  slot: {
    height: PILL_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  plus: {
    width: DOCK_BAR_HEIGHT,
    height: DOCK_BAR_HEIGHT,
    borderRadius: DOCK_BAR_HEIGHT / 2,
    alignItems: "center",
    justifyContent: "center",
  },
});

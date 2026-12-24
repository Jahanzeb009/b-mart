import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { useTheme } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FileText, House, Plus, User } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useAppDockState, type DockTab } from "./AppDockContext";

const TABS: { key: DockTab; href: "/" | "/khata" | "/profile" }[] = [
  { key: "home", href: "/" },
  { key: "khata", href: "/khata" },
  { key: "profile", href: "/profile" },
];

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const SHOW_MS = 220;
const HIDE_MS = 180;
const SLIDE = 28;

export const AppDock = () => {
  const { mode, active, onPlus, setHeight } = useAppDockState();
  const { colors } = useTheme();
  const inset = useSafeAreaInsets();
  const reduced = useReducedMotion();

  const shown = mode !== "hidden";
  const showBar = mode === "full" || mode === "tabs-only";
  const showPlus = mode === "full" || mode === "fab";
  const progress = useSharedValue(shown ? 1 : 0);
  const bar = useSharedValue(showBar ? 1 : 0);
  const plus = useSharedValue(showPlus ? 1 : 0);

  useEffect(() => {
    if (mode === "hidden") setHeight(0);
  }, [mode, setHeight]);

  useEffect(() => {
    const duration = shown ? SHOW_MS : HIDE_MS;
    const timing = (to: number) =>
      reduced ? to : withTiming(to, { duration, easing: EASE_OUT });
    progress.set(timing(shown ? 1 : 0));
    bar.set(timing(showBar ? 1 : 0));
    plus.set(timing(showPlus ? 1 : 0));
  }, [shown, showBar, showPlus, reduced, progress, bar, plus]);

  const wrapStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: reduced
      ? []
      : [{ translateY: (1 - progress.get()) * SLIDE }],
  }));

  const capsuleStyle = useAnimatedStyle(() => ({
    opacity: bar.get(),
    transform: reduced ? [] : [{ translateY: (1 - bar.get()) * 10 }],
  }));

  const plusStyle = useAnimatedStyle(() => {
    const p = plus.get();
    return {
      opacity: p,
      width: 64 * p,
      marginLeft: 12 * p,
      transform: reduced ? [] : [{ translateY: (1 - p) * 10 }],
    };
  });

  const go = (tab: DockTab, href: (typeof TABS)[number]["href"]) => {
    if (showBar && active === tab) return;
    Haptics.selectionAsync();
    router.navigate(href);
  };

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View
        pointerEvents={shown ? "box-none" : "none"}
        onLayout={(e) => {
          if (shown) setHeight(e.nativeEvent.layout.height);
        }}
        style={[
          styles.wrap,
          { paddingBottom: Math.max(inset.bottom, 10) + 6 },
          wrapStyle,
        ]}
      >
        <Animated.View
          pointerEvents={showBar ? "auto" : "none"}
          style={[
            styles.capsule,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
            capsuleStyle,
          ]}
        >
          {TABS.map((tab) => {
            const on = active === tab.key;
            const Icon =
              tab.key === "home"
                ? House
                : tab.key === "khata"
                  ? FileText
                  : User;
            return (
              <Pressable
                key={tab.key}
                onPress={() => go(tab.key, tab.href)}
                style={[
                  styles.slot,
                  on && { backgroundColor: colors.primary },
                ]}
              >
                <Icon
                  size={22}
                  color={on ? "#fff" : colors.text + "99"}
                  strokeWidth={on ? 2.4 : 2}
                />
              </Pressable>
            );
          })}
        </Animated.View>

        <Animated.View
          pointerEvents={showPlus ? "auto" : "none"}
          style={[styles.plusWrap, plusStyle]}
        >
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              onPlus?.();
            }}
            style={[styles.plus, { backgroundColor: colors.primary }]}
          >
            <Plus size={28} color="#fff" strokeWidth={2.4} />
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
  },
  plusWrap: {
    overflow: "hidden",
    alignItems: "flex-end",
    height: 64,
  },
  capsule: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 40,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    height: 64,
  },
  slot: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  plus: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
});

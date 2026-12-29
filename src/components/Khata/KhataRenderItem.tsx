import {
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  TextLayoutEventData,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleCheck,
  Clock,
  Undo2,
  User,
} from "lucide-react-native";
import { Text } from "../ui/text";
import { formatCurrency } from "@utils";
import { KhataItemTypes } from "@types";
import { memo, useCallback, useEffect, useState } from "react";
import { useTheme } from "@src/theme";
import { calculateTotal } from "@helper";
import { selectionAsync } from "expo-haptics";

const COLLAPSED_LINES = 2;

/** Memoised: pass stable callbacks, or every row renders on each change. */
const KhataRenderItem = memo(({
  item,
  editMode,
  isSelected,
  onSelect,
  onLongPress,
  onPress,
  pendingTarget,
  pendingStartedAt,
  pendingDelayMs,
  onTogglePending,
  onCancelPending,
}: {
  item: KhataItemTypes;
  editMode: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onLongPress: (id: string) => void;
  onPress: (item: KhataItemTypes) => void;
  pendingTarget?: boolean;
  pendingStartedAt?: number;
  pendingDelayMs: number;
  onTogglePending: (id: string, targetValue: boolean) => void;
  onCancelPending: (id: string) => void;
}) => {
  const [expanded, setExpanded] = useState(false);
  const [lineCount, setLineCount] = useState(0);

  const is_completed = item.is_completed;

  const pressed = useSharedValue(0);
  const { colors } = useTheme();
  const rowBg = isSelected ? colors.primary + "15" : colors.card;
  const canExpand = lineCount > COLLAPSED_LINES;
  const muted = colors.text + "99";

  const updated_at = new Date(item.updated_at).toLocaleTimeString("en-US", {
    timeStyle: "short",
  });
  const totalAmount = +calculateTotal(item.description)!;
  const author =
    item.updated_by_user?.username || item.created_by_user.username;

  useEffect(() => {
    setExpanded(false);
    setLineCount(0);
  }, [item.id]);

  const onTextLayout = useCallback(
    (e: NativeSyntheticEvent<TextLayoutEventData>) => {
      const lines = e.nativeEvent.lines.length;
      setLineCount((prev) => (prev === lines ? prev : lines));
    },
    [],
  );

  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * 0.01 }],
  }));

  const completedStyle = {
    textDecorationLine: is_completed ? "line-through" : "none",
    textDecorationColor: "red",
    textDecorationStyle: "double" as const,
  };

  return (
    <Animated.View style={[pressStyle, { marginBottom: 8 }]}>
      <Pressable
        style={{
          backgroundColor: rowBg,
          borderRadius: 14,
          borderCurve: "continuous",
          borderWidth: 1,
          borderColor: colors.border,
          overflow: "hidden",
          paddingHorizontal: 12,
          paddingVertical: 8,
        }}
        onPress={() => {
          if (editMode) {
            onSelect(item.id);
          } else {
            onPress(item);
          }
        }}
        onPressIn={() => {
          pressed.value = withTiming(1, { duration: 120 });
        }}
        onPressOut={() => {
          pressed.value = withTiming(0, { duration: 120 });
        }}
        delayLongPress={500}
        onLongPress={() => {
          if (!editMode) {
            onLongPress(item.id);
          }
        }}
      >
        <View style={styles.header}>
          {editMode && (
            <View style={{ marginRight: 6 }}>
              {isSelected ? (
                <CheckCircle2 size={20} color={colors.primary} />
              ) : (
                <Circle size={20} color={colors.text + "50"} />
              )}
            </View>
          )}
          <Text
            selectable={false}
            size="md"
            bold
            numberOfLines={1}
            style={StyleSheet.flatten([
              { color: colors.text, flex: 1, marginRight: 8 },
              completedStyle,
            ])}
          >
            {item.cust_name}
          </Text>
          {pendingTarget !== undefined && pendingStartedAt !== undefined ? (
            <UndoPill
              startedAt={pendingStartedAt}
              delayMs={pendingDelayMs}
              onPress={() => onCancelPending(item.id)}
            />
          ) : (
            <Pressable
              onPress={() => onTogglePending(item.id, !is_completed)}
              style={styles.checkHit}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              {is_completed ? (
                <CircleCheck size={20} color={colors.primary} />
              ) : (
                <Circle size={20} color={colors.text + "55"} />
              )}
            </Pressable>
          )}
          <View
            style={[
              styles.amountBadge,
              { backgroundColor: colors.primary + "28" },
            ]}
          >
            <Text
              selectable={false}
              size="sm"
              bold
              style={{
                color: colors.primary,
                fontVariant: ["tabular-nums"],
              }}
            >
              {formatCurrency(totalAmount)}
            </Text>
          </View>
        </View>

        <View
          style={[styles.divider, { backgroundColor: colors.border }]}
        />

        {!!item.description && (
          <View collapsable={false} style={{ marginBottom: 6 }}>
            <Text
              selectable={false}
              size="sm"
              onTextLayout={onTextLayout}
              pointerEvents="none"
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                opacity: 0.01,
              }}
            >
              {item.description}
            </Text>
            <Text
              selectable={false}
              size="sm"
              numberOfLines={expanded ? undefined : COLLAPSED_LINES}
              style={{ color: colors.text + "CC" }}
            >
              {item.description}
            </Text>
          </View>
        )}

        <View style={styles.footer}>
          <View style={styles.meta}>
            <User size={13} color={muted} />
            <Text selectable={false} size="xs" style={{ color: muted }}>
              by {author}
            </Text>
            <Clock size={13} color={muted} style={{ marginLeft: 8 }} />
            <Text selectable={false} size="xs" style={{ color: muted }}>
              {updated_at}
            </Text>
          </View>
          {canExpand && (
            <Pressable
              onPress={() => {
                selectionAsync();
                if (editMode) {
                  onSelect(item.id);
                  return;
                }
                setExpanded((pre) => !pre);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={[
                styles.chevronHit,
                { backgroundColor: colors.primary + "22" },
              ]}
            >
              <View
                style={{
                  transform: [{ rotate: expanded ? "180deg" : "0deg" }],
                }}
              >
                <ChevronDown
                  size={16}
                  color={colors.primary}
                  strokeWidth={3}
                />
              </View>
            </Pressable>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
});

KhataRenderItem.displayName = "KhataRenderItem";

const UndoPill = ({
  startedAt,
  delayMs,
  onPress,
}: {
  startedAt: number;
  delayMs: number;
  onPress: () => void;
}) => {
  const { colors } = useTheme();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(interval);
  }, []);

  const remaining = Math.max(
    0,
    Math.ceil((startedAt + delayMs - now) / 1000),
  );

  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: colors.primary + "15",
        marginRight: 6,
      }}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    >
      <Undo2 size={14} color={colors.primary} />
      <Text
        selectable={false}
        size="xs"
        bold
        style={{ color: colors.primary }}
      >
        Undo {remaining}s
      </Text>
    </Pressable>
  );
};

export default KhataRenderItem;

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
  },
  checkHit: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 2,
  },
  amountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginTop: 6,
    marginBottom: 6,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  meta: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginRight: 8,
  },
  chevronHit: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});

import {
  NativeSyntheticEvent,
  Platform,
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
import { HStack } from "../ui/hstack";
import { VStack } from "../ui/vstack";
import {
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleCheckBig,
  Undo2,
} from "lucide-react-native";
import { Text } from "../ui/text";
import { formatCurrency } from "@utils";
import { KhataItemTypes } from "@types";
import { useCallback, useEffect, useState } from "react";
import { useTheme } from "@react-navigation/native";
import { calculateTotal } from "@helper";
import { LinearGradient } from "expo-linear-gradient";

const COLLAPSED_LINES = 2;

const KhataRenderItem = ({
  item,
  editMode,
  isSelected,
  onSelect,
  onLongPress,
  onPress,
  index,
  totalCount,
  pendingTarget,
  pendingStartedAt,
  pendingDelayMs,
  onTogglePending,
  onCancelPending,
}: {
  item: KhataItemTypes;
  index: number;
  editMode: boolean;
  totalCount: number;
  isSelected: boolean;
  onSelect: () => void;
  onLongPress: () => void;
  onPress: () => void;
  pendingTarget?: boolean;
  pendingStartedAt?: number;
  pendingDelayMs: number;
  onTogglePending: (targetValue: boolean) => void;
  onCancelPending: () => void;
}) => {
  const [expanded, setExpanded] = useState(false);
  const [lineCount, setLineCount] = useState(0);

  const is_completed = item.is_completed;

  const pressed = useSharedValue(0);
  const { colors, dark } = useTheme();
  const rowBg = isSelected ? colors.primary + "15" : colors.card;
  const canExpand = lineCount > COLLAPSED_LINES && Platform.OS !== "web";

  const updated_at = new Date(item.updated_at).toLocaleTimeString("en-US", {
    timeStyle: "short",
  });
  const totalAmount = +calculateTotal(item.description)!;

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
    textDecorationStyle: "double",
  };

  const chevronAniStyle = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: withTiming(expanded ? "180deg" : "0deg", { duration: 220 }),
      },
    ],
  }));

  return (
    <Animated.View style={pressStyle}>
      <Pressable
        style={{
          marginTop: index !== 0 ? 3 : 0,
          backgroundColor: rowBg,
          borderTopLeftRadius: 5,
          borderTopRightRadius: 5,
          borderBottomLeftRadius: index === totalCount - 1 ? 20 : 5,
          borderBottomRightRadius: index === totalCount - 1 ? 20 : 5,
          overflow: "hidden",
        }}
        onPress={() => {
          if (editMode) {
            onSelect();
          } else {
            onPress();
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
            onLongPress();
          }
        }}
      >
        <HStack className="p-3 justify-between items-start">
          {editMode && (
            <View style={{ justifyContent: "center", marginRight: 10 }}>
              {isSelected ? (
                <CheckCircle2 size={22} color={colors.primary} />
              ) : (
                <Circle size={22} color={colors.text + "50"} />
              )}
            </View>
          )}
          <VStack className="flex-1 gap-1">
            <Text
              selectable={false}
              size="lg"
              bold
              // @ts-ignore
              style={StyleSheet.flatten([
                { color: colors.text },
                completedStyle,
              ])}
            >
              {item.cust_name}
            </Text>

            {!!item.description && (
              <View>
                <Text
                  selectable={false}
                  size="md"
                  onTextLayout={onTextLayout}
                  style={{
                    position: "absolute",
                    opacity: 0,
                    width: "100%",
                  }}
                >
                  {item.description}
                </Text>
                <Text
                  selectable={false}
                  size="md"
                  numberOfLines={expanded ? undefined : COLLAPSED_LINES}
                  style={{ color: colors.text + "99" }}
                >
                  {item.description}
                </Text>
              </View>
            )}

            <HStack className="justify-between">
              <Text
                selectable={false}
                size="xs"
                style={{ color: colors.text + "99", fontStyle: "italic" }}
              >
                by{" "}
                {item.updated_by_user?.username ||
                  item.created_by_user.username}
              </Text>
              <Text
                selectable={false}
                size="xs"
                style={{ color: colors.text + "60" }}
              >
                {updated_at}
              </Text>
            </HStack>
          </VStack>
          <VStack className="items-end gap-2">
            <View
              style={[
                styles.amountBadge,
                { backgroundColor: colors.primary + "20" },
              ]}
            >
              <Text
                selectable={false}
                size="md"
                bold
                style={{ color: colors.primary }}
              >
                {formatCurrency(totalAmount)}
              </Text>
            </View>
            {pendingTarget !== undefined && pendingStartedAt !== undefined ? (
              <UndoPill
                startedAt={pendingStartedAt}
                delayMs={pendingDelayMs}
                onPress={onCancelPending}
              />
            ) : (
              <Pressable
                onPress={() => onTogglePending(!is_completed)}
                style={{ padding: 5 }}
                hitSlop={{
                  top: 10,
                  bottom: 10,
                  left: 10,
                  right: 10,
                }}
              >
                {is_completed ? (
                  <CircleCheckBig color={colors.primary} />
                ) : (
                  <Circle color={"grey"} />
                )}
              </Pressable>
            )}
          </VStack>
        </HStack>

        {canExpand && (
          <Pressable
            onPress={() => {
              if (editMode) {
                onSelect();
              } else {
                setExpanded((pre) => !pre);
              }
            }}
            hitSlop={{ top: 6, bottom: 6, left: 20, right: 20 }}
          >
            <LinearGradient
              colors={
                dark
                  ? [
                      "rgba(0,0,0,0)",
                      "rgba(0,0,0,0.18)",
                      "rgba(0,0,0,0.38)",
                      "rgba(0,0,0,0.55)",
                    ]
                  : [
                      "rgba(0,0,0,0)",
                      "rgba(0,0,0,0.04)",
                      "rgba(0,0,0,0.08)",
                      "rgba(0,0,0,0.12)",
                    ]
              }
              locations={[0, 0.35, 0.7, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.expandBar}
            >
              <Animated.View style={chevronAniStyle}>
                <ChevronDown size={24} color={colors.text + "99"} />
              </Animated.View>
            </LinearGradient>
          </Pressable>
        )}
      </Pressable>
    </Animated.View>
  );
};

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
  iconBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  amountBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  expandBar: {
    paddingVertical: 8,
    justifyContent: "center",
    alignItems: "center",
  },
});

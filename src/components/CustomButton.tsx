import { JSX } from "react";
import { useTheme } from "@src/theme";
import { selectionAsync } from "expo-haptics";
import { Pressable, StyleProp, TextStyle, View, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import LoadingIndicator from "./LoadingIndicator";
import { Text } from "./ui/text";

export type ButtonVariant = "solid" | "outline" | "text";

export type CustomButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  icon?: JSX.Element;
};

const CustomButton = ({
  label,
  onPress,
  variant = "solid",
  loading = false,
  disabled = false,
  style,
  textStyle,
  icon,
}: CustomButtonProps) => {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const isDisabled = disabled || loading;

  const variants: Record<
    ButtonVariant,
    { background: string; border: string; content: string }
  > = {
    solid: {
      background: colors.primary,
      border: "transparent",
      content: "#fff",
    },
    outline: {
      background: "transparent",
      border: colors.border,
      content: colors.primary,
    },
    text: {
      background: "transparent",
      border: "transparent",
      content: colors.primary,
    },
  };
  const current = variants[variant];

  const aniStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const animateTo = (value: number) => {
    scale.value = withTiming(value, { duration: 100 });
  };

  return (
    <Animated.View style={aniStyle}>
      <Pressable
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        onPressIn={() => animateTo(0.97)}
        onPressOut={() => animateTo(1)}
        onPress={() => {
          selectionAsync();
          onPress?.();
        }}
      >
        <View
          className="rounded-2xl items-center justify-center"
          style={[
            {
              paddingVertical: 8,
              paddingHorizontal: 16,
              borderWidth: 1,
              backgroundColor: current.background,
              borderColor: current.border,
              opacity: disabled ? 0.5 : 1,
            },
            style,
          ]}
        >
          <View className="gap-2 min-h-[24] flex-row items-center justify-center">
            {loading ? (
              <LoadingIndicator color={current.content} size={24} />
            ) : (
              <>
                {icon}
                <Text
                  className="font-extrabold text-md"
                  style={[{ color: current.content }, textStyle]}
                >
                  {label}
                </Text>
              </>
            )}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
};

export default CustomButton;

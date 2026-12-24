import React, {
  forwardRef,
  JSX,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { useTheme } from "@react-navigation/native";
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { Text } from "./ui/text";
import { FONT } from "@src/theme";

/**
 * Vertical padding applied to the inner TextInput. An overlay that has to line
 * up with the typed text glyph-for-glyph must use the exact same value.
 */
export const INPUT_VERTICAL_PADDING = Platform.select({
  android: 5,
  ios: 8,
  default: 5,
});

/**
 * Horizontal padding on the inner TextInput, and on any overlay behind it.
 *
 * It must be stated explicitly and be identical on both layers. A native text
 * view (UITextView / EditText) applies its own horizontal inset that RN does
 * not zero out unless you set one, while a plain <Text> gets none — so the
 * two layers wrapped at different widths and the calc results drifted into
 * the middle of typed lines. That reads as the text being drawn twice.
 */
export const INPUT_HORIZONTAL_PADDING = 0;

type CustomTextInputProps = {
  label?: string;
  containerStyle?: ViewStyle;
  pressableStyle?: ViewStyle;
  leftIcon?: JSX.Element;
  rightIcon?: JSX.Element;
  /** Rendered behind the text, sized to the input box. Not touchable. */
  overlay?: React.ReactNode;
} & TextInput["props"];

const CustomInput = forwardRef<TextInput, CustomTextInputProps>(
  (
    {
      label,
      containerStyle,
      pressableStyle,
      style,
      leftIcon,
      rightIcon,
      overlay,
      onFocus,
      onBlur,
      ...rest
    },
    ref,
  ) => {
    const { colors } = useTheme();

    const [isFocused, setIsFocused] = useState(false);

    const inputRef = useRef<TextInput>(null);

    useImperativeHandle(ref, () => inputRef.current as TextInput);

    const aniStyle = useAnimatedStyle(() => ({
      borderColor: withTiming(isFocused ? colors.primary : colors.border),
    }));

    const isCompact = !label && !overlay && !rest.multiline;

    return (
      <Animated.View
        style={[
          {
            backgroundColor: colors.card,
            borderRadius: 10,
            borderWidth: 1,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            ...(isCompact ? { minHeight: 48 } : null),
          },
          aniStyle,
          containerStyle,
        ]}
      >
        {leftIcon && <View style={{ paddingLeft: 12 }}>{leftIcon}</View>}
        <Pressable
          onPress={() => inputRef.current?.focus()}
          style={[
            {
              flex: 1,
              justifyContent: "center",
              gap: Platform.select({
                web: 5,
                default: 0,
              }),
              paddingBottom: label
                ? Platform.select({
                    web: 5,
                    default: 0,
                  })
                : 0,
              paddingTop: label ? 5 : 0,
              paddingLeft: !!leftIcon ? 0 : 8,
            },
            pressableStyle,
          ]}
        >
          {label && (
            <Text
              style={{
                color: isFocused ? colors.primary : colors.text + "90",
                fontWeight: "bold",
              }}
              size="xs"
            >
              {label}
            </Text>
          )}
          <View style={isCompact ? { flex: 1, justifyContent: "center" } : undefined}>
            {overlay && (
              <View
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                {overlay}
              </View>
            )}
            <TextInput
              ref={inputRef}
              onFocus={(e) => {
                setIsFocused(true);
                onFocus?.(e);
              }}
              onBlur={(e) => {
                setIsFocused(false);
                onBlur?.(e);
              }}
              placeholderTextColor={"grey"}
              selectionColor={colors.primary}
              style={[
                {
                  color: colors.text,
                  fontFamily: FONT.regular,
                  outline: "none",
                  paddingVertical: isCompact ? 0 : INPUT_VERTICAL_PADDING,
                  paddingHorizontal: INPUT_HORIZONTAL_PADDING,
                  backgroundColor: "transparent",
                  textAlignVertical: "center",
                  ...(Platform.OS === "android"
                    ? { includeFontPadding: false }
                    : null),
                },
                style,
              ]}
              {...rest}
            />
          </View>
        </Pressable>
        {rightIcon}
      </Animated.View>
    );
  },
);

export default CustomInput;

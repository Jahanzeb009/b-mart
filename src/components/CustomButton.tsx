import React, { useState } from "react";
import { useTheme } from "@react-navigation/native";
import { selectionAsync } from "expo-haptics";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { Button } from "./ui/button";
import { Spinner } from "./ui/spinner";
import { StyleSheet } from "react-native";

const CustomButton = ({
  onPress,
  style,
  children,
  loading,
  ...props
}: React.ComponentProps<typeof Button> & { loading?: boolean }) => {
  const { colors } = useTheme();
  const [isPressed, setIsPressed] = useState(false);

  const aniStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          scale: withTiming(isPressed ? 0.97 : 1),
        },
      ],
    };
  });

  return (
    <Animated.View style={aniStyle}>
      <Button
        onPressIn={() => setIsPressed(true)}
        onPressOut={() => setIsPressed(false)}
        style={StyleSheet.flatten([
          { borderRadius: 5, backgroundColor: colors.primary },
          style,
        ])}
        onPress={(e) => {
          selectionAsync();
          onPress?.(e);
        }}
        children={loading ? <Spinner color={"white"} /> : children}
        {...props}
      />
    </Animated.View>
  );
};

export default CustomButton;

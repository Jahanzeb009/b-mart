import { Platform, ActivityIndicator, ColorValue } from "react-native";
import { useTheme } from "@react-navigation/native";
import {
  Host,
  LoadingIndicator as NativeLoadingIndicator,
} from "@expo/ui/jetpack-compose";
import { size as NSize } from "@expo/ui/jetpack-compose/modifiers";

const LoadingIndicator = ({
  color,
  size,
}: {
  color?: ColorValue;
  size?: number;
}) => {
  const { colors } = useTheme();
  if (Platform.OS === "android")
    return (
      <Host matchContents>
        <NativeLoadingIndicator
          color={color ?? colors.primary}
          modifiers={size ? [NSize(size, size)] : []}
        />
      </Host>
    );
  return <ActivityIndicator color={color ?? colors.primary} />;
};

export default LoadingIndicator;

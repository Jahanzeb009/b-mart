import { ColorValue } from "react-native";
import {
  Host,
  LoadingIndicator as NativeLoadingIndicator,
} from "@expo/ui/jetpack-compose";
import { size as NSize } from "@expo/ui/jetpack-compose/modifiers";
import { useTheme } from "@src/theme";

// Compose is Android-only: importing it on iOS or web fails while loading.
const LoadingIndicator = ({
  color,
  size,
}: {
  color?: ColorValue;
  size?: number;
}) => {
  const { colors } = useTheme();
  return (
    <Host matchContents>
      <NativeLoadingIndicator
        color={color ?? colors.primary}
        modifiers={size ? [NSize(size, size)] : []}
      />
    </Host>
  );
};

export default LoadingIndicator;

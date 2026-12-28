import { ActivityIndicator, ColorValue } from "react-native";
import { useTheme } from "@src/theme";

const LoadingIndicator = ({
  color,
}: {
  color?: ColorValue;
  size?: number;
}) => {
  const { colors } = useTheme();
  return <ActivityIndicator color={color ?? colors.primary} />;
};

export default LoadingIndicator;

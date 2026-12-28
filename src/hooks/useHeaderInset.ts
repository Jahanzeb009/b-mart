import { Platform } from "react-native";
import { useHeaderHeight } from "expo-router/react-navigation";

// On iOS 26+ the native header is see-through and content starts behind it.
const HEADER_OVERLAPS =
  Platform.OS === "ios" && parseInt(String(Platform.Version), 10) >= 26;

/** Top space a screen needs to start below the header; 0 where it already does. */
export const useHeaderInset = () => {
  const headerHeight = useHeaderHeight();
  return HEADER_OVERLAPS ? headerHeight : 0;
};

import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import LoadingIndicator from "@components/LoadingIndicator";

/** Cached images load faster than this, so they never show the indicator. */
const SHOW_AFTER_MS = 150;

/** Loading indicator centred over an image. Mount it while the image loads. */
export const ImageLoader = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;
  return (
    <View style={styles.container} pointerEvents="none">
      <LoadingIndicator size={32} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
});

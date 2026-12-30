import {
  View,
  StyleSheet,
  TouchableWithoutFeedback,
} from "react-native";
import React, { useState } from "react";
import { useTheme } from "@src/theme";
import { ImageLoader } from "@components/ImageLoader";
// import FastImage, { FastImageProps } from "@d11/react-native-fast-image";
import Animated, { measure, useAnimatedRef } from "react-native-reanimated";
import { runOnJS, runOnUI } from "react-native-worklets";
import { Image } from "react-native";

const NO_IMAGE = require("../../assets/images/icon_grey.png");

type Props = {
  // source: FastImageProps["source"];
  // resizeMode?: FastImageProps["resizeMode"];
  // style?: View["props"]["style"];
  // imageStyle?: FastImageProps["style"];
  // onPress?: (m: ReturnType<typeof measure>) => void;
};

const CustomImage = ({
  source,
  resizeMode = "cover",
  onPress,
  style,
  imageStyle,
  blurRadius
}: Props) => {
  const [isLoading, setIsLoading] = useState(false);
  // Remembers which photo failed, so that a new one is tried again.
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const failed = !!source?.uri && source.uri === failedUri;
  const { colors } = useTheme();
  const imageRef = useAnimatedRef<Animated.View>();

  const handlePress = () => {
    if (!onPress) return;
    runOnUI(() => {
      const m = measure(imageRef);
      runOnJS(onPress)(m);
    })();
  };

  const content = (
    <Animated.View
      ref={imageRef}
      style={[styles.container, { backgroundColor: colors.card }, style]}
    >
      {/* <FastImage */}
      <Image
        source={failed ? NO_IMAGE : source}
        blurRadius={blurRadius}
        onLoadStart={() => setIsLoading(true)}
        onLoadEnd={() => setIsLoading(false)}
        // Android sends no onLoadEnd for a photo that can't be opened.
        onError={() => {
          setIsLoading(false);
          setFailedUri(source?.uri ?? null);
        }}
        style={[StyleSheet.absoluteFill, styles.image, imageStyle]}
        resizeMode={resizeMode}
      />
      {isLoading && <ImageLoader />}
    </Animated.View>
  );

  if (!onPress) return content;

  return (
    <TouchableWithoutFeedback onPress={handlePress}>
      {content}
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  // Without a size, a bundled image is drawn at its own size and gets cut off.
  image: { width: "100%", height: "100%" },
  container: {
    overflow: "hidden",
    borderRadius: 10,
  },
});

export default CustomImage;

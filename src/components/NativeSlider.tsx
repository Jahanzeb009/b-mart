import Slider from "@react-native-community/slider";
import type { NativeSliderProps } from "./NativeSlider.types";

/** Web (and any platform without a native Expo UI slider). */
const NativeSlider = ({
  value,
  min,
  max,
  step,
  onValueChange,
  onSlidingComplete,
  minimumTrackTintColor,
  maximumTrackTintColor,
  thumbTintColor,
}: NativeSliderProps) => (
  <Slider
    minimumValue={min}
    maximumValue={max}
    step={step}
    value={value}
    onValueChange={onValueChange}
    onSlidingComplete={onSlidingComplete}
    minimumTrackTintColor={minimumTrackTintColor}
    maximumTrackTintColor={maximumTrackTintColor}
    thumbTintColor={thumbTintColor}
    style={{ width: "100%", alignSelf: "stretch" }}
  />
);

export default NativeSlider;

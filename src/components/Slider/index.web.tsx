import RNSlider, { SliderProps } from "@react-native-community/slider";
import { NativeSliderProps } from "./types";

/** Web (and any platform without a native Expo UI slider). */
const Slider = ({ ...rest }: NativeSliderProps) => (
  <RNSlider style={[{ width: "100%", alignSelf: "stretch" }]} {...rest} />
);

export default Slider;

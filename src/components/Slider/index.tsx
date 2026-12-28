import NSlider from "@expo/ui/community/slider";
import { NativeSliderProps } from "./types";

/** Web (and any platform without a native Expo UI slider). */
const Slider = ({ ...rest }: NativeSliderProps) => <NSlider {...rest} />;

export default Slider;

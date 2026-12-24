import { useRef, useState } from "react";
import { View } from "react-native";
import { Host, Slider } from "@expo/ui/jetpack-compose";
import { height, width as composeWidth } from "@expo/ui/jetpack-compose/modifiers";
import type { NativeSliderProps } from "./NativeSlider.types";

const TRACK_H = 40;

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
}: NativeSliderProps) => {
  const latest = useRef(value);
  latest.current = value;
  const steps = Math.max(0, Math.round((max - min) / step) - 1);
  const [trackWidth, setTrackWidth] = useState(0);

  return (
    <View
      onLayout={(e) => {
        const next = Math.floor(e.nativeEvent.layout.width);
        if (next > 0 && next !== trackWidth) setTrackWidth(next);
      }}
      style={{ width: "100%", height: TRACK_H, overflow: "hidden" }}
    >
      {trackWidth > 0 ? (
        <Host style={{ width: trackWidth, height: TRACK_H }}>
          <Slider
            value={value}
            min={min}
            max={max}
            steps={steps}
            onValueChange={(next) => {
              latest.current = next;
              onValueChange(next);
            }}
            onValueChangeFinished={() => onSlidingComplete?.(latest.current)}
            colors={{
              thumbColor: thumbTintColor,
              activeTrackColor: minimumTrackTintColor,
              inactiveTrackColor: maximumTrackTintColor,
            }}
            modifiers={[composeWidth(trackWidth), height(TRACK_H)]}
          />
        </Host>
      ) : null}
    </View>
  );
};

export default NativeSlider;

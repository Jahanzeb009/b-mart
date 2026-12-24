import { useRef, useState } from "react";
import { View } from "react-native";
import { Host, Slider } from "@expo/ui/swift-ui";
import { frame, tint } from "@expo/ui/swift-ui/modifiers";
import type { NativeSliderProps } from "./NativeSlider.types";

const TRACK_H = 44;

const NativeSlider = ({
  value,
  min,
  max,
  step,
  onValueChange,
  onSlidingComplete,
  minimumTrackTintColor,
}: NativeSliderProps) => {
  const latest = useRef(value);
  latest.current = value;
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
            step={step}
            onValueChange={(next) => {
              latest.current = next;
              onValueChange(next);
            }}
            onEditingChanged={(isEditing) => {
              if (!isEditing) onSlidingComplete?.(latest.current);
            }}
            modifiers={[
              frame({ width: trackWidth, height: TRACK_H }),
              ...(minimumTrackTintColor ? [tint(minimumTrackTintColor)] : []),
            ]}
          />
        </Host>
      ) : null}
    </View>
  );
};

export default NativeSlider;

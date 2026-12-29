import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useResolveClassNames } from "uniwind";

const STROKE = 2.5;

export function DownloadProgressRing(props: {
  readonly fraction: number;
  readonly size: number;
  readonly children: ReactNode;
}) {
  const { size } = props;
  const track = useResolveClassNames("bg-border").backgroundColor;
  const filled = useResolveClassNames("bg-primary").backgroundColor;
  const radius = (size - STROKE) / 2;
  const length = 2 * Math.PI * radius;
  const circle = {
    cx: size / 2,
    cy: size / 2,
    r: radius,
    fill: "none",
    strokeWidth: STROKE,
  };
  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle {...circle} stroke={track} />
        <Circle
          {...circle}
          stroke={filled}
          strokeDasharray={[length, length]}
          strokeDashoffset={length * (1 - props.fraction)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {props.children}
    </View>
  );
}

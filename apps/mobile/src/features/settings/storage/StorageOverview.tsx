import { formatBytes } from "@t3tools/shared/formatBytes";
import { useGT } from "gt-react-native";
import { View } from "react-native";

import { AppText as Text } from "../../../components/ui/AppText";
import { cn } from "../../../lib/cn";

export interface StorageSegment {
  readonly id: string;
  readonly label: string;
  readonly bytes: number;
  readonly colorClassName: string;
}

/** The total, and a bar split by what takes the space. */
export function StorageOverview(props: {
  readonly segments: ReadonlyArray<StorageSegment>;
  readonly freeBytes: number | null;
}) {
  const gt = useGT();
  const total = props.segments.reduce((sum, segment) => sum + segment.bytes, 0);
  const shown = props.segments.filter((segment) => segment.bytes > 0);
  return (
    <View className="gap-4 rounded-3xl bg-grouped-card p-5">
      <View className="flex-row items-baseline justify-between gap-3">
        <Text className="font-t3-bold text-3xl text-foreground">{formatBytes(total)}</Text>
        {props.freeBytes === null ? null : (
          <Text className="shrink text-right text-sm text-foreground-muted">
            {gt`${{ size: formatBytes(props.freeBytes) }} free on this device`}
          </Text>
        )}
      </View>
      <View className="h-3 flex-row gap-0.5 overflow-hidden rounded-full bg-subtle">
        {shown.map((segment) => (
          <View
            key={segment.id}
            className={cn("h-full min-w-1", segment.colorClassName)}
            style={{ flexGrow: segment.bytes, flexBasis: 0 }}
          />
        ))}
      </View>
      <View className="gap-3">
        {props.segments.map((segment) => (
          <View key={segment.id} accessible className="flex-row items-center gap-3">
            <View className={cn("size-2.5 rounded-full", segment.colorClassName)} />
            <Text className="min-w-0 flex-1 text-base text-foreground">{segment.label}</Text>
            <Text className="text-base text-foreground-muted">{formatBytes(segment.bytes)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

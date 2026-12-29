import { requireOptionalNativeModule } from "expo";

import type { BackgroundHold } from "./downloadManager";

/** Android only; iOS suspends the app instead, and a download continues on return. */
const native = requireOptionalNativeModule<{
  begin(name: string): number;
  progress(id: number, percent: number): void;
  end(id: number): void;
  wait(milliseconds: number): Promise<void>;
}>("T3BackgroundDownloads");

export function holdBackground(name: string): BackgroundHold {
  const id = native?.begin(name) ?? 0;
  if (!native || id === 0) return { progress: () => {}, end: () => {} };
  return {
    progress: (percent) => native.progress(id, percent),
    end: () => native.end(id),
  };
}

/** React Native stops JavaScript timers while an Android app is off screen; this wait goes on. */
export function backgroundWait(milliseconds: number): Promise<void> {
  return native
    ? native.wait(milliseconds)
    : new Promise((resolve) => setTimeout(resolve, milliseconds));
}

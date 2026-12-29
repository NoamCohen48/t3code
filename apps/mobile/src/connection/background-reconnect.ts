import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";

const listeners = new Set<() => void>();

/** Checks every connection at once, as a return to the app does. Off screen nothing else does. */
export function requestBackgroundReconnect(): void {
  for (const listener of listeners) listener();
}

export const backgroundReconnects = Stream.callback<"application-active-long">((queue) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const listener = () => void Queue.offerUnsafe(queue, "application-active-long");
      listeners.add(listener);
      return listener;
    }),
    (listener) => Effect.sync(() => listeners.delete(listener)),
  ).pipe(Effect.asVoid),
);

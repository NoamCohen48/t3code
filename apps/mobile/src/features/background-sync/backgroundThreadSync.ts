import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import * as Option from "effect/Option";
import { requireOptionalNativeModule } from "expo";

import { environmentCatalog } from "../../connection/catalog";
import { requestBackgroundReconnect } from "../../connection/background-reconnect";
import { isAppActive } from "../../lib/appState";
import { whenLaunchSettled } from "../../lib/launchSettled";
import { appAtomRegistry } from "../../state/atom-registry";
import { environmentSession } from "../../state/session";
import { savingThreadPages } from "../../state/threads";

/** Under the native limit of 90 seconds, so the task ends on its own terms. */
const SYNC_LIMIT_MS = 75_000;
/** A computer that is turned off must not keep the others' phone awake. */
const CONNECT_LIMIT_MS = 30_000;
/** The thread list arrives a moment after the connection, and the saves start after that. */
const QUIET_MS = 5_000;

function followConnections(): { readonly connected: () => boolean; readonly stop: () => void } {
  const releases = new Map<EnvironmentId, () => void>();
  return {
    connected: () => {
      // Android can start the app for this task, and then the saved environments load meanwhile.
      const { isReady, entries } = appAtomRegistry.get(environmentCatalog.catalogValueAtom);
      if (!isReady) return false;
      let connected = true;
      for (const [environmentId, entry] of entries) {
        if (!entry.enabled) continue;
        const atom = environmentSession.preparedConnectionValueAtom(environmentId);
        if (!releases.has(environmentId)) releases.set(environmentId, appAtomRegistry.mount(atom));
        if (Option.isNone(appAtomRegistry.get(atom))) connected = false;
      }
      return connected;
    },
    stop: () => {
      for (const release of releases.values()) release();
    },
  };
}

/**
 * Stays awake while the app reconnects and saves the threads that finished meanwhile. The saving
 * itself is `installIdleThreadPages`, which runs as in the open app.
 */
export async function syncThreadsInBackground(): Promise<void> {
  if (isAppActive()) return;
  requestBackgroundReconnect();
  const connections = followConnections();
  const startedAt = Date.now();
  let quietSince = startedAt;
  try {
    while (!isAppActive() && Date.now() - startedAt < SYNC_LIMIT_MS) {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      const connecting = !connections.connected() && Date.now() - startedAt < CONNECT_LIMIT_MS;
      if (connecting || savingThreadPages() > 0) quietSince = Date.now();
      if (Date.now() - quietSince >= QUIET_MS) return;
    }
  } finally {
    connections.stop();
  }
}

/** Android only: iOS gives the app no comparable time. */
export function installBackgroundThreadSync(): () => void {
  const native = requireOptionalNativeModule<{ schedule(): Promise<void> }>("T3BackgroundSync");
  if (!native) return () => {};
  void whenLaunchSettled()
    .then(() => native.schedule())
    .catch((error: unknown) => console.warn("[background-sync] could not schedule", error));
  return () => {};
}

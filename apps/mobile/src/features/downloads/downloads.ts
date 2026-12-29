import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import * as Atom from "effect/reactivity/Atom";

import { environmentCatalog } from "../../connection/catalog";
import { subscribeAppActive } from "../../lib/appState";
import { whenLaunchSettled } from "../../lib/launchSettled";
import { appAtomRegistry } from "../../state/atom-registry";
import { backgroundWait, holdBackground } from "./backgroundHold";
import { makeDownloadManager } from "./downloadManager";
import { type Download, downloadKey, type DownloadRequest, type Downloads } from "./downloadModel";
import { askToShowDownloadNotices } from "./downloadNotice";
import { downloadStore } from "./downloadStore";
import { resolveDownloadUrl, transferDownload } from "./downloadTransfer";

export const downloadsAtom = Atom.make<Downloads>(new Map()).pipe(
  Atom.keepAlive,
  Atom.withLabel("mobile:downloads"),
);

// One atom per file, so a card redraws for its own progress only.
const downloadAtom = Atom.family((key: string) =>
  Atom.make((get): Download | null => get(downloadsAtom).get(key) ?? null).pipe(
    Atom.withLabel(`mobile:download:${key}`),
  ),
);

const reconnects = new Map<EnvironmentId, () => void>();

/** Follows each environment that a stopped download waits for, and continues once it is back. */
function followReconnects(downloads: Downloads) {
  const waiting = new Set<EnvironmentId>();
  for (const { environmentId, status } of downloads.values()) {
    if (status._tag === "Stopped" && status.reason === "network") waiting.add(environmentId);
  }
  for (const [environmentId, stop] of reconnects) {
    if (waiting.has(environmentId)) continue;
    reconnects.delete(environmentId);
    stop();
  }
  for (const environmentId of waiting) {
    if (reconnects.has(environmentId)) continue;
    reconnects.set(
      environmentId,
      appAtomRegistry.subscribe(environmentCatalog.sessionGenerationAtom(environmentId), () =>
        manager.resume(environmentId),
      ),
    );
  }
}

const manager = makeDownloadManager({
  store: downloadStore,
  resolveUrl: resolveDownloadUrl,
  transfer: transferDownload,
  holdBackground,
  wait: backgroundWait,
  now: Date.now,
  publish: (downloads) => {
    appAtomRegistry.set(downloadsAtom, downloads);
    followReconnects(downloads);
  },
});

let loaded: Promise<void> | null = null;
const whenLoaded = () =>
  (loaded ??= manager
    .load()
    .catch((error: unknown) => console.warn("[downloads] could not read saved files", error)));

/** Continues downloads the app was closed on, now and each time the app comes back. */
export function installDownloads(): () => void {
  void whenLoaded();
  const resume = () => void whenLoaded().then(() => manager.resume());
  void whenLaunchSettled().then(resume);
  return subscribeAppActive(resume);
}

/** Null when the file was never downloaded. */
export function useDownload(
  target: Pick<DownloadRequest, "environmentId" | "attachmentId">,
): Download | null {
  return useAtomValue(downloadAtom(downloadKey(target)));
}

/** Starts a download, or continues a stopped one. It goes on whatever screen shows. */
export function startDownload(request: DownloadRequest): void {
  void whenLoaded().then(() => {
    manager.start(request);
    askToShowDownloadNotices();
  });
}

export const removeDownload = manager.remove;
export const removeDownloadedFiles = manager.removeDownloaded;
export const removeEnvironmentDownloads = (environmentId: EnvironmentId) =>
  whenLoaded().then(() => manager.removeEnvironment(environmentId));

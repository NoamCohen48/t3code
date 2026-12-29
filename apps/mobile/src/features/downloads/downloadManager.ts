import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";

import {
  type Download,
  downloadKey,
  type DownloadRecord,
  type DownloadRequest,
  type Downloads,
  type DownloadStatus,
  type DownloadStopReason,
  keptFiles,
} from "./downloadModel";

const MAX_RUNNING = 4;
/** Waits between tries that received nothing new. Any new byte starts the list over. */
const RETRY_DELAYS_MS = [1_000, 3_000, 10_000, 30_000];
const PROGRESS_STEP_MS = 250;

export interface DownloadStore {
  readonly load: () => Promise<ReadonlyArray<{ record: DownloadRecord; finished: boolean }>>;
  readonly create: (request: DownloadRequest) => DownloadRecord;
  readonly finish: (record: DownloadRecord) => void;
  readonly remove: (record: DownloadRecord) => void;
  /** Bytes on disk, or 0 without a file. */
  readonly size: (record: DownloadRecord) => number;
}

/** Keeps the network and shows a notification while a download runs outside the app. */
export interface BackgroundHold {
  readonly progress: (percent: number) => void;
  readonly end: () => void;
}

export interface DownloadManagerDeps {
  readonly store: DownloadStore;
  /** Null while the environment is unreachable. `fresh` rules out a URL handed out before. */
  readonly resolveUrl: (
    record: DownloadRecord,
    options: { readonly fresh: boolean; readonly signal: AbortSignal },
  ) => Promise<string | null>;
  readonly transfer: (input: {
    readonly url: string;
    readonly fileUri: string;
    readonly offset: number;
    readonly signal: AbortSignal;
    readonly onProgress: (receivedBytes: number) => void;
  }) => Promise<void>;
  readonly holdBackground: (name: string) => BackgroundHold;
  readonly wait: (ms: number, signal: AbortSignal) => Promise<void>;
  readonly now: () => number;
  readonly publish: (downloads: Downloads) => void;
}

const httpStatus = (cause: unknown) =>
  Number(/HTTP (\d{3})/.exec(cause instanceof Error ? cause.message : "")?.[1] ?? 0);

/** The server refuses the URL, or the file behind one it gave out earlier is gone. */
const isGone = (cause: unknown) =>
  [404, 410].includes(httpStatus(cause)) ||
  (cause instanceof Error && "_tag" in cause && cause._tag === "AssetAttachmentNotFoundError");

const isStorageFull = (cause: unknown) =>
  cause instanceof Error && /ENOSPC|no space left/i.test(cause.message);

/** Rejects when `signal` aborts: a cancelled native transfer does not always settle. */
function untilAborted<A>(work: Promise<A>, signal: AbortSignal): Promise<A> {
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new Error("The download was cancelled."));
    if (signal.aborted) return onAbort();
    signal.addEventListener("abort", onAbort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

export type DownloadManager = ReturnType<typeof makeDownloadManager>;

export function makeDownloadManager(deps: DownloadManagerDeps) {
  let downloads: Downloads = new Map();
  const jobs = new Map<string, { controller: AbortController; hold: BackgroundHold }>();
  const queue: string[] = [];
  let running = 0;

  const publish = (next: Downloads) => {
    downloads = next;
    deps.publish(next);
  };
  const update = (key: string, change: Partial<Pick<Download, "status" | "receivedBytes">>) => {
    const current = downloads.get(key);
    if (current) publish(new Map(downloads).set(key, { ...current, ...change }));
  };
  const drop = (keys: ReadonlyArray<string>) => {
    const next = new Map(downloads);
    for (const key of keys) next.delete(key);
    publish(next);
  };

  const attempt = async (
    key: string,
    download: Download,
    fresh: boolean,
    signal: AbortSignal,
  ): Promise<void> => {
    let offset = deps.store.size(download);
    if (download.sizeBytes > 0 && offset > download.sizeBytes) offset = 0;
    if (download.sizeBytes > 0 && offset === download.sizeBytes) return;
    const url = await untilAborted(deps.resolveUrl(download, { fresh, signal }), signal);
    if (url === null) throw new Error("The environment is unreachable.");
    update(key, { status: { _tag: "Downloading" }, receivedBytes: offset });
    let shownAt = 0;
    const onProgress = (receivedBytes: number) => {
      if (signal.aborted || deps.now() - shownAt < PROGRESS_STEP_MS) return;
      shownAt = deps.now();
      update(key, { receivedBytes });
      if (download.sizeBytes > 0) {
        jobs
          .get(key)
          ?.hold.progress(Math.min(100, Math.floor((receivedBytes / download.sizeBytes) * 100)));
      }
    };
    await untilAborted(
      deps.transfer({ url, fileUri: download.fileUri, offset, signal, onProgress }),
      signal,
    );
    if (download.sizeBytes > 0 && deps.store.size(download) !== download.sizeBytes) {
      throw new Error("The download has the wrong size.");
    }
  };

  /** Null once the file is complete. */
  const transferAll = async (
    key: string,
    download: Download,
    signal: AbortSignal,
  ): Promise<DownloadStopReason | null> => {
    let failures = 0;
    let fresh = false;
    for (;;) {
      const before = deps.store.size(download);
      try {
        await attempt(key, download, fresh, signal);
        return null;
      } catch (cause) {
        if (signal.aborted) throw cause;
        if (isStorageFull(cause)) return "storage";
        if (isGone(cause)) return "unavailable";
        fresh = httpStatus(cause) !== 0;
        const received = deps.store.size(download);
        update(key, { receivedBytes: received });
        failures = received > before ? 1 : failures + 1;
        const delay = RETRY_DELAYS_MS[failures - 1];
        if (delay === undefined) return "network";
        await untilAborted(deps.wait(delay, signal), signal);
      }
    }
  };

  const run = async (key: string) => {
    const job = jobs.get(key);
    const download = downloads.get(key);
    if (!job || !download) return;
    const { signal } = job.controller;
    let status: DownloadStatus;
    try {
      const reason = await transferAll(key, download, signal);
      if (reason === null) deps.store.finish(download);
      status = reason === null ? { _tag: "Downloaded" } : { _tag: "Stopped", reason };
    } catch {
      if (signal.aborted) return;
      status = { _tag: "Stopped", reason: "storage" };
    }
    jobs.delete(key);
    job.hold.end();
    update(key, { status, receivedBytes: deps.store.size(download) });
  };

  const pump = () => {
    while (running < MAX_RUNNING && queue.length > 0) {
      const key = queue.shift()!;
      if (!jobs.has(key)) continue;
      running += 1;
      void run(key).finally(() => {
        running -= 1;
        pump();
      });
    }
  };

  const enqueue = (key: string, download: Download) => {
    // Held from the tap on: Android only grants it while the app is on screen.
    jobs.set(key, {
      controller: new AbortController(),
      hold: deps.holdBackground(download.name),
    });
    publish(new Map(downloads).set(key, { ...download, status: { _tag: "Waiting" } }));
    queue.push(key);
    pump();
  };

  const remove = (keys: ReadonlyArray<string>) => {
    for (const key of keys) {
      const job = jobs.get(key);
      jobs.delete(key);
      // Left in line, it would run beside a new download of the same file.
      const place = queue.indexOf(key);
      if (place !== -1) queue.splice(place, 1);
      job?.controller.abort();
      job?.hold.end();
      const download = downloads.get(key);
      if (download) deps.store.remove(download);
    }
    drop(keys);
  };

  const start = (request: DownloadRequest) => {
    const key = downloadKey(request);
    const current = downloads.get(key);
    if (jobs.has(key) || current?.status._tag === "Downloaded") return;
    enqueue(
      key,
      current ?? {
        ...deps.store.create(request),
        status: { _tag: "Waiting" },
        receivedBytes: 0,
      },
    );
  };

  return {
    /**
     * Reads what earlier runs left. A download the app was closed on comes back as stopped.
     * Call it once, before anything else.
     */
    load: async () => {
      const next = new Map<string, Download>();
      for (const { record, finished } of await deps.store.load()) {
        next.set(downloadKey(record), {
          ...record,
          receivedBytes: deps.store.size(record),
          status: finished ? { _tag: "Downloaded" } : { _tag: "Stopped", reason: "network" },
        });
      }
      publish(next);
    },
    /** Starts a download, or continues a stopped one. */
    start,
    /** Continues every download that lost its connection, or only one environment's. */
    resume: (environmentId?: EnvironmentId) => {
      for (const download of downloads.values()) {
        if (environmentId !== undefined && download.environmentId !== environmentId) continue;
        if (download.status._tag === "Stopped" && download.status.reason === "network") {
          start(download);
        }
      }
    },
    /** Cancels a running download, or deletes a finished one, with its file. */
    remove: (target: Pick<DownloadRequest, "environmentId" | "attachmentId">) =>
      remove([downloadKey(target)]),
    /** Deletes every file except those still downloading. */
    removeKept: () => remove(keptFiles(downloads).map(downloadKey)),
    removeEnvironment: (environmentId: EnvironmentId) =>
      remove(
        [...downloads].flatMap(([key, download]) =>
          download.environmentId === environmentId ? [key] : [],
        ),
      ),
  };
}

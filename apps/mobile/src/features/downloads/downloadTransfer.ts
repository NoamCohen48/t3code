import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import * as Option from "effect/Option";
import { DownloadTask, File } from "expo-file-system";

import { refreshAssetUrl } from "../../state/assets";
import { appAtomRegistry } from "../../state/atom-registry";
import { environmentSession } from "../../state/session";
import { backgroundWait } from "./backgroundHold";
import type { DownloadManagerDeps } from "./downloadManager";
import type { DownloadRecord } from "./downloadModel";

/** Signed URLs last an hour. One still valid needs no connection to the environment. */
const URL_REUSE_MS = 50 * 60_000;
const CONNECTION_WAIT_MS = 20_000;
const urls = new Map<string, { readonly url: string; readonly at: number }>();

/** Runs `work` once the environment is connected, or returns null when that takes too long. */
async function whileConnected<A>(
  environmentId: EnvironmentId,
  signal: AbortSignal,
  work: () => Promise<A>,
): Promise<A | null> {
  const connectionAtom = environmentSession.preparedConnectionValueAtom(environmentId);
  let release = () => {};
  const connected = new Promise<boolean>((resolve) => {
    release = appAtomRegistry.subscribe(
      connectionAtom,
      (connection) => {
        if (Option.isSome(connection)) resolve(true);
      },
      { immediate: true },
    );
    signal.addEventListener("abort", () => resolve(false), { once: true });
    void backgroundWait(CONNECTION_WAIT_MS).then(() => resolve(false));
  });
  try {
    return (await connected) ? await work() : null;
  } finally {
    release();
  }
}

export const resolveDownloadUrl: DownloadManagerDeps["resolveUrl"] = async (
  record: DownloadRecord,
  { fresh, signal },
) => {
  const known = urls.get(record.id);
  if (!fresh && known && Date.now() - known.at < URL_REUSE_MS) return known.url;
  const url = await whileConnected(record.environmentId, signal, () =>
    refreshAssetUrl(
      record.environmentId,
      {
        _tag: "attachment",
        attachmentId: record.attachmentId,
        fileName: record.name,
        mimeType: record.mimeType,
      },
      signal,
    ),
  );
  if (url !== null) urls.set(record.id, { url, at: Date.now() });
  return url;
};

export const transferDownload: DownloadManagerDeps["transfer"] = async (input) => {
  const file = new File(input.fileUri);
  const options = {
    signal: input.signal,
    onProgress: ({ bytesWritten }: { readonly bytesWritten: number }) =>
      input.onProgress(bytesWritten),
  };
  if (input.offset > 0) {
    // On Android the resume data is the number of bytes already on disk.
    await DownloadTask.fromSavable(
      {
        url: input.url,
        fileUri: input.fileUri,
        isDirectory: false,
        resumeData: String(input.offset),
      },
      options,
    ).resumeAsync();
  } else {
    await File.createDownloadTask(input.url, file, options).downloadAsync();
  }
};

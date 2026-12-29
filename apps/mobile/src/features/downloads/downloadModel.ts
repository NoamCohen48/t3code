import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";

/** A file as its chat message names it. */
export interface DownloadRequest {
  readonly environmentId: EnvironmentId;
  readonly attachmentId: string;
  readonly name: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
}

export interface DownloadRecord extends DownloadRequest {
  /** Names the download's own folder, so two files with one name never meet. */
  readonly id: string;
  readonly fileUri: string;
  readonly createdAt: number;
}

export type DownloadStopReason = "network" | "unavailable" | "storage";

export type DownloadStatus =
  | { readonly _tag: "Waiting" }
  | { readonly _tag: "Downloading" }
  | { readonly _tag: "Stopped"; readonly reason: DownloadStopReason }
  | { readonly _tag: "Downloaded" };

export interface Download extends DownloadRecord {
  readonly status: DownloadStatus;
  readonly receivedBytes: number;
}

export type Downloads = ReadonlyMap<string, Download>;

export function downloadKey(
  target: Pick<DownloadRequest, "environmentId" | "attachmentId">,
): string {
  return `${target.environmentId}/${target.attachmentId}`;
}

/** Between 0 and 1. A file of unknown size stays at 0 until it is done. */
export function downloadFraction(download: Download): number {
  if (download.status._tag === "Downloaded") return 1;
  if (download.sizeBytes <= 0) return 0;
  return Math.min(1, download.receivedBytes / download.sizeBytes);
}

/** What can be deleted: finished files and stopped ones, largest first. */
export function keptFiles(downloads: Downloads): ReadonlyArray<Download> {
  return [...downloads.values()]
    .filter(({ status }) => status._tag === "Downloaded" || status._tag === "Stopped")
    .sort((left, right) => right.receivedBytes - left.receivedBytes);
}

/** Every byte the downloads take, finished or not. */
export function downloadsSize(downloads: Downloads): number {
  let total = 0;
  for (const download of downloads.values()) total += download.receivedBytes;
  return total;
}

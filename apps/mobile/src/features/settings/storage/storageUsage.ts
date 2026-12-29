import * as Effect from "effect/Effect";
import * as Atom from "effect/reactivity/Atom";
import { Directory, Paths } from "expo-file-system";
import { Image } from "expo-image";

import { COMPOSER_ATTACHMENT_DIRECTORY } from "../../../lib/composerAttachmentFiles";

const DRAFT_DIRECTORIES = [
  COMPOSER_ATTACHMENT_DIRECTORY,
  "composer-drafts",
  "thread-outbox",
  "incoming-shares",
  "pull-request-drafts",
];

function directorySize(directory: Directory): number {
  return directory.exists ? (directory.size ?? 0) : 0;
}

export interface FileStorageUsage {
  readonly draftBytes: number;
  readonly temporaryBytes: number;
  readonly freeBytes: number;
}

/** What files outside the downloads take. Read again each time the Storage screen opens. */
export const fileStorageUsageAtom = Atom.make(
  Effect.sync((): FileStorageUsage => ({
    draftBytes: DRAFT_DIRECTORIES.reduce(
      (total, name) => total + directorySize(new Directory(Paths.document, name)),
      0,
    ),
    temporaryBytes: directorySize(new Directory(Paths.cache)),
    freeBytes: Paths.availableDiskSpace,
  })),
).pipe(Atom.withLabel("mobile:storage:files"));

/** Clears saved images. Android and the app clear other temporary files on their own. */
export const clearTemporaryFilesAtom = Atom.fn((_: void, get) =>
  Effect.promise(() => Image.clearDiskCache()).pipe(
    Effect.tap(() => Effect.sync(() => get.refresh(fileStorageUsageAtom))),
  ),
).pipe(Atom.withLabel("mobile:storage:clear-temporary"));

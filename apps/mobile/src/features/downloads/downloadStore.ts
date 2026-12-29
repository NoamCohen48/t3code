import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Directory, File, Paths } from "expo-file-system";

import { downloadFileName } from "../../lib/attachmentDownload";
import { uuidv4 } from "../../lib/uuid";
import type { DownloadStore } from "./downloadManager";
import type { DownloadRecord } from "./downloadModel";

const RECORD_FILE = "download.json";
/** An empty file, so marking a download as finished cannot leave a half-written record. */
const FINISHED_FILE = "finished";

const StoredDownload = Schema.Struct({
  environmentId: EnvironmentId,
  attachmentId: Schema.String,
  name: Schema.String,
  mimeType: Schema.String,
  sizeBytes: Schema.Number,
  fileName: Schema.String,
  createdAt: Schema.Number,
});
const StoredDownloadJson = Schema.fromJsonString(StoredDownload);
const decodeStored = Schema.decodeUnknownOption(StoredDownloadJson);
const encodeStored = Schema.encodeSync(StoredDownloadJson);

// Paths.document, not the cache: Android empties the cache when the phone runs low on space.
const rootDirectory = () => new Directory(Paths.document, "downloads");
const directoryOf = (id: string) => new Directory(rootDirectory(), id);

/** Null, after cleaning up, for a folder without a record or a finished one without its file. */
async function readDownload(directory: Directory) {
  const finished = new File(directory, FINISHED_FILE).exists;
  const text = await new File(directory, RECORD_FILE).text().catch(() => "");
  const stored = Option.getOrNull(decodeStored(text));
  if (stored === null) {
    // Never deletes a finished file over a record that could not be read this time.
    if (!finished) directory.delete();
    return null;
  }
  const { fileName, ...request } = stored;
  const file = new File(directory, "file", fileName);
  if (finished && !file.exists) {
    directory.delete();
    return null;
  }
  return {
    record: { ...request, id: directory.name, fileUri: file.uri } satisfies DownloadRecord,
    finished,
  };
}

export const downloadStore: DownloadStore = {
  load: async () => {
    const root = rootDirectory();
    if (!root.exists) return [];
    const directories = root.list().filter((entry) => entry instanceof Directory);
    const found = await Promise.all(directories.map(readDownload));
    return found.filter((download) => download !== null);
  },
  create: (request) => {
    const id = uuidv4();
    // The file has a folder of its own, so it can never take the record's name.
    const directory = new Directory(directoryOf(id), "file");
    directory.create({ intermediates: true });
    const fileName = downloadFileName(request.name, request.mimeType);
    const stored = {
      environmentId: request.environmentId,
      attachmentId: request.attachmentId,
      name: request.name,
      mimeType: request.mimeType,
      sizeBytes: request.sizeBytes,
      createdAt: Date.now(),
    };
    // Without its record the file still opens now, and the next launch deletes it.
    void new File(directoryOf(id), RECORD_FILE)
      .write(encodeStored({ ...stored, fileName }))
      .catch((error: unknown) => console.warn("[downloads] could not save a record", error));
    return { ...stored, id, fileUri: new File(directory, fileName).uri };
  },
  finish: (record) => {
    new File(directoryOf(record.id), FINISHED_FILE).create({ overwrite: true });
  },
  remove: (record) => {
    const directory = directoryOf(record.id);
    if (directory.exists) directory.delete();
  },
  size: (record) => {
    const file = new File(record.fileUri);
    return file.exists ? (file.size ?? 0) : 0;
  },
};

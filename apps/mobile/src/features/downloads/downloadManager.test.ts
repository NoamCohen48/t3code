import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { expect, it } from "vite-plus/test";

import { type DownloadManagerDeps, makeDownloadManager } from "./downloadManager";
import { downloadKey, type DownloadRecord, type Downloads } from "./downloadModel";

const environmentId = EnvironmentId.make("home");
const request = (attachmentId: string, sizeBytes = 100) => ({
  environmentId,
  attachmentId,
  name: `${attachmentId}.zip`,
  mimeType: "application/zip",
  sizeBytes,
});

type Transfer = Parameters<DownloadManagerDeps["transfer"]>[0] & {
  readonly finish: () => void;
  readonly fail: (received: number, message?: string) => void;
};

async function settle() {
  for (let turn = 0; turn < 50; turn++) await Promise.resolve();
}

function setup(saved: ReadonlyArray<{ record: DownloadRecord; finished: boolean }> = []) {
  const sizes = new Map<string, number>();
  const transfers: Transfer[] = [];
  const holds = new Set<string>();
  let state: Downloads = new Map();
  let waits = 0;
  const manager = makeDownloadManager({
    store: {
      load: async () => saved,
      create: (input) => ({
        ...input,
        id: input.attachmentId,
        fileUri: `file:///${input.attachmentId}`,
        createdAt: 0,
      }),
      finish: () => {},
      remove: (record) => void sizes.delete(record.fileUri),
      size: (record) => sizes.get(record.fileUri) ?? 0,
    },
    resolveUrl: async (record) => `https://host/${record.id}`,
    transfer: (input) =>
      new Promise((resolve, reject) => {
        transfers.push({
          ...input,
          finish: () => {
            sizes.set(input.fileUri, 100);
            resolve();
          },
          fail: (received, message = "connection reset") => {
            sizes.set(input.fileUri, received);
            reject(new Error(message));
          },
        });
      }),
    holdBackground: (name) => {
      holds.add(name);
      return { progress: () => {}, end: () => void holds.delete(name) };
    },
    wait: async () => void waits++,
    now: () => 0,
    publish: (downloads) => {
      state = downloads;
    },
  });
  return {
    manager,
    transfers,
    holds,
    sizes,
    waits: () => waits,
    status: (id: string) =>
      state.get(downloadKey({ environmentId, attachmentId: id }))?.status ?? null,
  };
}

it("downloads four files at once and starts the next as one ends", async () => {
  const test = setup();
  for (const id of ["a", "b", "c", "d", "e"]) test.manager.start(request(id));
  test.manager.start(request("a"));
  await settle();
  expect(test.transfers.map(({ url }) => url)).toEqual(
    ["a", "b", "c", "d"].map((id) => `https://host/${id}`),
  );
  expect(test.status("e")).toEqual({ _tag: "Waiting" });

  test.transfers[1]!.finish();
  await settle();
  expect(test.status("b")).toEqual({ _tag: "Downloaded" });
  expect(test.transfers[4]!.url).toBe("https://host/e");
  expect(test.holds).not.toContain("b.zip");
  expect(test.holds).toContain("e.zip");
});

it("continues from the bytes on disk, and gives up only when tries bring nothing new", async () => {
  const test = setup();
  test.manager.start(request("a"));
  await settle();
  test.transfers[0]!.fail(40);
  await settle();
  expect(test.transfers[1]!.offset).toBe(40);
  for (let count = 1; test.status("a")?._tag !== "Stopped"; count++) {
    expect(count).toBeLessThan(10);
    test.transfers[count]!.fail(40);
    await settle();
  }
  expect(test.status("a")).toEqual({ _tag: "Stopped", reason: "network" });
  expect(test.holds.size).toBe(0);

  test.manager.resume();
  await settle();
  expect(test.transfers.at(-1)!.offset).toBe(40);
  test.transfers.at(-1)!.finish();
  await settle();
  expect(test.status("a")).toEqual({ _tag: "Downloaded" });
});

it("does not retry a file the computer no longer has, or resume it on its own", async () => {
  const test = setup();
  test.manager.start(request("a"));
  await settle();
  test.transfers[0]!.fail(0, "HTTP 404");
  await settle();
  test.manager.resume();
  await settle();
  expect(test.status("a")).toEqual({ _tag: "Stopped", reason: "unavailable" });
  expect(test.transfers).toHaveLength(1);
});

it("cancels one download without touching the others, and can start it again", async () => {
  const test = setup();
  test.manager.start(request("a"));
  test.manager.start(request("b"));
  await settle();
  test.sizes.set("file:///a", 30);
  test.manager.remove(request("a"));
  await settle();
  expect(test.status("a")).toBeNull();
  expect(test.transfers[0]!.signal.aborted).toBe(true);
  expect(test.transfers[1]!.signal.aborted).toBe(false);
  expect(test.holds).toEqual(new Set(["b.zip"]));

  test.manager.start(request("a"));
  await settle();
  expect(test.transfers[2]!.offset).toBe(0);
});

it("runs a waiting download once after it was cancelled and started again", async () => {
  const test = setup();
  for (const id of ["a", "b", "c", "d", "e"]) test.manager.start(request(id));
  test.manager.remove(request("e"));
  test.manager.start(request("e"));
  await settle();
  test.transfers[0]!.finish();
  test.transfers[1]!.finish();
  await settle();
  expect(test.transfers.filter(({ url }) => url.endsWith("/e"))).toHaveLength(1);
});

it("keeps finished files and continues unfinished ones after the app was closed", async () => {
  const record = (id: string): DownloadRecord => ({
    ...request(id),
    id,
    fileUri: `file:///${id}`,
    createdAt: 0,
  });
  const test = setup([
    { record: record("done"), finished: true },
    { record: record("half"), finished: false },
  ]);
  test.sizes.set("file:///done", 100).set("file:///half", 50);
  await test.manager.load();
  test.manager.start(request("done"));
  test.manager.resume();
  await settle();
  expect(test.transfers.map(({ url, offset }) => [url, offset])).toEqual([
    ["https://host/half", 50],
  ]);

  test.manager.removeKept();
  expect(test.status("done")).toBeNull();
  expect(test.status("half")).toEqual({ _tag: "Downloading" });
});

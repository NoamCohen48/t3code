import { formatAttachmentSize } from "@t3tools/client-runtime/state/attachments";
import { type M, msg } from "gt-react-native";

import type { Download } from "./downloadModel";

/** The line under a file's name: what it is, or how its download is going. */
export function downloadDetail(
  input: { readonly typeLabel: string; readonly sizeBytes: number },
  download: Download | null,
  m: M,
  locale: string | undefined,
): string {
  const size = formatAttachmentSize(input.sizeBytes, m, locale);
  const typeAndSize = `${input.typeLabel} · ${size}`;
  if (download === null) return typeAndSize;
  const received = formatAttachmentSize(download.receivedBytes, m, locale);
  switch (download.status._tag) {
    case "Downloaded":
      return m(msg`${{ typeAndSize }} · Downloaded`);
    case "Waiting":
      return m(msg`Waiting to download · ${{ size }}`);
    case "Downloading":
      return m(msg`${{ received }} of ${{ size }}`);
    case "Stopped":
      switch (download.status.reason) {
        case "network":
          return m(msg`Stopped at ${{ received }} of ${{ size }}`);
        case "storage":
          return m(msg("Not enough space on this device"));
        case "unavailable":
          return m(msg("No longer on the computer"));
      }
  }
}

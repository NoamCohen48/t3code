import { requireNativeModule } from "expo";

import { beginForegroundHandoff } from "../../lib/foreground-handoff";
import type { Download } from "./downloadModel";

const APK_MIME_TYPE = "application/vnd.android.package-archive";

/** Agents often send an APK without its type, and then nothing on the phone offers to install it. */
function viewerMimeType({ name, mimeType }: Pick<Download, "name" | "mimeType">): string {
  if (/\.apk$/i.test(name)) return APK_MIME_TYPE;
  return mimeType.split(";", 1)[0]?.trim() || "application/octet-stream";
}

/** Opens a downloaded file in another app. False when the phone has no app for it. */
export async function openDownload(download: Download): Promise<boolean> {
  const endHandoff = beginForegroundHandoff();
  try {
    await requireNativeModule<{ openFile(uri: string, mimeType: string): Promise<void> }>(
      "T3NativeControls",
    ).openFile(download.fileUri, viewerMimeType(download));
    return true;
  } catch (cause) {
    if (/ActivityNotFound|No Activity found|cannot be previewed/i.test(String(cause))) return false;
    throw cause;
  } finally {
    endHandoff();
  }
}

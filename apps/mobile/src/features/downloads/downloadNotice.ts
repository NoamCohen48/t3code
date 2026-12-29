import { PermissionsAndroid, Platform } from "react-native";

let asked = false;

/**
 * Downloads run without the permission, but Android 13 and later then hide their notification.
 * Android itself stops asking after two refusals.
 */
export function askToShowDownloadNotices(): void {
  if (asked || Platform.OS !== "android" || Number(Platform.Version) < 33) return;
  asked = true;
  void PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS").catch((error: unknown) =>
    console.warn("[downloads] could not ask to show notifications", error),
  );
}

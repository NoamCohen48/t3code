import Constants from "expo-constants";

/** The fork's own app name, or null in the official variants. */
export const PERSONAL_APP_NAME: string | null =
  Constants.expoConfig?.extra?.appVariant === "personal" ? Constants.expoConfig.name : null;

export type MobileStageLabel = "Dev" | "Nightly";

export function resolveMobileStageLabel(appVariant: unknown): MobileStageLabel | null {
  // oxlint-disable-next-line t3code/no-untranslated-copy -- release channel names
  if (appVariant === "development") return "Dev";
  // oxlint-disable-next-line t3code/no-untranslated-copy -- release channel names
  if (appVariant === "preview") return "Nightly";
  return null;
}

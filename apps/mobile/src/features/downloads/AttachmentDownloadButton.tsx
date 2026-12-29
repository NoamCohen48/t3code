import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import { useGT, useMessages } from "gt-react-native";
import { Pressable } from "react-native";

import { SymbolView } from "../../components/ui/AppSymbol";
import * as Dialog from "../../components/ui/Dialog";
import { type Download, downloadFraction, type DownloadRequest } from "./downloadModel";
import { DownloadProgressRing } from "./DownloadProgressRing";
import { removeDownload, startDownload } from "./downloads";
import { openDownload } from "./openDownload";

type Action = {
  readonly icon: "arrow.down" | "xmark" | "arrow.clockwise" | "arrow.up.right";
  readonly label: string;
  readonly onPress: () => void;
};

/** The button at the end of a file card: download, cancel, continue, or open. */
export function AttachmentDownloadButton(props: {
  readonly request: DownloadRequest;
  readonly download: Download | null;
  /** The environment is unreachable or the message is not sent yet. */
  readonly unavailable: boolean;
  /** Opens the file inside the app, for a type no other app on the phone opens. */
  readonly onOpenInApp: () => void;
}) {
  const gt = useGT();
  const messages = useMessages();
  const { request, download } = props;
  const { name } = request;
  const status = download?.status._tag ?? "None";
  const running = status === "Waiting" || status === "Downloading";

  const open = async (file: Download) => {
    try {
      if (!(await openDownload(file))) props.onOpenInApp();
    } catch (cause) {
      Dialog.alert(
        gt`Could not open file`,
        errorDisplayMessage(cause, messages) ?? gt`Please try again.`,
      );
    }
  };

  const action = ((): Action => {
    if (download?.status._tag === "Downloaded") {
      return {
        icon: "arrow.up.right",
        label: gt`Open ${{ name }} in another app`,
        onPress: () => void open(download),
      };
    }
    if (running) {
      return {
        icon: "xmark",
        label: gt`Cancel download of ${{ name }}`,
        onPress: () => removeDownload(request),
      };
    }
    return {
      icon: status === "Stopped" ? "arrow.clockwise" : "arrow.down",
      label: status === "Stopped" ? gt`Continue download of ${{ name }}` : gt`Download ${{ name }}`,
      onPress: () => startDownload(request),
    };
  })();

  const disabled = props.unavailable && !running && status !== "Downloaded";
  const percent = download ? Math.floor(downloadFraction(download) * 100) : 0;
  const icon = (
    <SymbolView
      name={action.icon}
      size={running ? 13 : 18}
      tintColorClassName={running ? "accent-foreground" : "accent-foreground-muted"}
      type="monochrome"
    />
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      accessibilityState={{ disabled, busy: running }}
      accessibilityValue={running ? { min: 0, max: 100, now: percent } : undefined}
      disabled={disabled}
      className="mr-1 min-h-12 w-12 items-center justify-center rounded-lg active:bg-subtle disabled:opacity-40"
      onPress={action.onPress}
    >
      {running && download ? (
        <DownloadProgressRing fraction={downloadFraction(download)} size={32}>
          {icon}
        </DownloadProgressRing>
      ) : (
        icon
      )}
    </Pressable>
  );
}

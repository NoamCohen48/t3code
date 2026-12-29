import { formatAttachmentSize } from "@t3tools/client-runtime/state/attachments";
import { T, useGT, useMessages } from "gt-react-native";
import { View } from "react-native";

import { AppBar } from "../../components/ui/AppBar";
import { AppText as Text } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import { useFormattingLocale } from "../../i18n/formattingLocale";
import { downloadDetail } from "./downloadDetail";
import { type Download, downloadFraction } from "./downloadModel";
import { DownloadProgressRing } from "./DownloadProgressRing";
import { removeDownload, startDownload } from "./downloads";

/** A ZIP opened before it is on the device. Leaving this screen does not stop the download. */
export function ArchiveDownloadView(props: {
  readonly download: Download;
  readonly onBack: () => void;
}) {
  const gt = useGT();
  const messages = useMessages();
  const locale = useFormattingLocale();
  const { download } = props;
  const stopped = download.status._tag === "Stopped";
  const fraction = downloadFraction(download);
  return (
    <View className="flex-1 bg-sheet">
      <AppBar
        title={download.name}
        subtitle={formatAttachmentSize(download.sizeBytes, messages, locale)}
        onBack={props.onBack}
      />
      <View className="flex-1 items-center justify-center gap-4 px-6">
        <DownloadProgressRing fraction={fraction} size={72}>
          <Text className="font-t3-medium text-base text-foreground">
            {`${Math.floor(fraction * 100)}%`}
          </Text>
        </DownloadProgressRing>
        <Text className="text-center text-base text-foreground">
          {downloadDetail(
            { typeLabel: "ZIP", sizeBytes: download.sizeBytes },
            download,
            messages,
            locale,
          )}
        </Text>
        {stopped ? null : (
          <Text className="text-center text-sm text-foreground-muted">
            <T>You can leave this screen. The download continues.</T>
          </Text>
        )}
        <View className="flex-row gap-3">
          <Button
            label={gt`Cancel download`}
            onPress={() => {
              props.onBack();
              removeDownload(download);
            }}
          />
          {stopped ? (
            <Button label={gt`Continue`} tone="primary" onPress={() => startDownload(download)} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

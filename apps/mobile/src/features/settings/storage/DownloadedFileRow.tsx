import { errorDisplayMessage } from "@t3tools/client-runtime/errors";
import { formatAttachmentSize } from "@t3tools/client-runtime/state/attachments";
import { useGT, useMessages } from "gt-react-native";
import { Pressable, View } from "react-native";

import { AppText as Text } from "../../../components/ui/AppText";
import * as Dialog from "../../../components/ui/Dialog";
import { SymbolView } from "../../../components/ui/AppSymbol";
import { PierreEntryIcon } from "../../../components/PierreEntryIcon";
import { useFormattingLocale } from "../../../i18n/formattingLocale";
import { downloadDetail } from "../../downloads/downloadDetail";
import type { Download } from "../../downloads/downloadModel";
import { removeDownload } from "../../downloads/downloads";
import { openDownload } from "../../downloads/openDownload";

export function DownloadedFileRow(props: {
  readonly download: Download;
  readonly environmentLabel: string | null;
}) {
  const gt = useGT();
  const messages = useMessages();
  const locale = useFormattingLocale();
  const { download } = props;
  const { name } = download;
  const size = formatAttachmentSize(download.receivedBytes, messages, locale);
  const finished = download.status._tag === "Downloaded";
  const detail = finished
    ? size
    : downloadDetail({ typeLabel: "", sizeBytes: download.sizeBytes }, download, messages, locale);

  const open = async () => {
    const result = await openDownload(download).catch(
      (cause: unknown) => errorDisplayMessage(cause, messages) ?? gt`Please try again.`,
    );
    if (result === true) return;
    Dialog.alert(
      gt`Could not open file`,
      result === false ? gt`No app on this device can open this file.` : result,
    );
  };
  const confirmDelete = () =>
    Dialog.confirm({
      title: gt`Delete ${{ name }}?`,
      message: gt`This frees ${{ size }}. You can download the file again from its thread.`,
      confirmText: gt`Delete`,
      destructive: true,
      onConfirm: () => removeDownload(download),
    });

  return (
    <View className="flex-row items-center">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={finished ? gt`Open ${{ name }}` : name}
        accessibilityValue={{ text: detail }}
        disabled={!finished}
        className="min-h-14 min-w-0 flex-1 flex-row items-center gap-3 py-2.5 pl-4 active:bg-subtle"
        onPress={() => void open()}
      >
        <PierreEntryIcon path={name} kind="file" size={24} />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="text-base text-foreground" numberOfLines={2}>
            {name}
          </Text>
          <Text className="text-xs text-foreground-muted" numberOfLines={1}>
            {[detail, props.environmentLabel].filter(Boolean).join(" · ")}
          </Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={gt`Delete ${{ name }}`}
        className="size-14 items-center justify-center active:bg-subtle"
        onPress={confirmDelete}
      >
        <SymbolView
          name="trash"
          size={18}
          tintColorClassName="accent-icon-muted"
          type="monochrome"
        />
      </Pressable>
    </View>
  );
}

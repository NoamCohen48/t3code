import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useFocusEffect } from "@react-navigation/native";
import { formatBytes } from "@t3tools/shared/formatBytes";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { T, useGT } from "gt-react-native";
import { useCallback } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText as Text } from "../../components/ui/AppText";
import * as Dialog from "../../components/ui/Dialog";
import { ListActionRow } from "../../components/ui/ListActionRow";
import { ScreenScrollView as ScrollView } from "../../components/ui/ScreenScrollView";
import { clearClientCacheAtom, clientCacheSummaryAtom } from "../../state/client-cache-state";
import { useSavedRemoteConnections } from "../../state/use-remote-environment-registry";
import { downloadedFiles, downloadsSize } from "../downloads/downloadModel";
import { downloadsAtom, removeDownloadedFiles } from "../downloads/downloads";
import { SettingsScreen } from "./components/SettingsScreen";
import { SettingsSection } from "./components/SettingsSection";
import { DownloadedFileRow } from "./storage/DownloadedFileRow";
import { StorageOverview } from "./storage/StorageOverview";
import { clearTemporaryFilesAtom, fileStorageUsageAtom } from "./storage/storageUsage";

export function SettingsStorageRouteScreen() {
  const gt = useGT();
  const insets = useSafeAreaInsets();
  const downloads = useAtomValue(downloadsAtom);
  const cache = AsyncResult.getOrElse(useAtomValue(clientCacheSummaryAtom), () => null);
  const usage = AsyncResult.getOrElse(useAtomValue(fileStorageUsageAtom), () => null);
  const refreshCache = useAtomRefresh(clientCacheSummaryAtom);
  const refreshUsage = useAtomRefresh(fileStorageUsageAtom);
  const cacheClear = useAtomValue(clearClientCacheAtom);
  const clearCache = useAtomSet(clearClientCacheAtom);
  const temporaryClear = useAtomValue(clearTemporaryFilesAtom);
  const clearTemporary = useAtomSet(clearTemporaryFilesAtom);
  const { savedConnectionsById } = useSavedRemoteConnections();
  useFocusEffect(
    useCallback(() => {
      refreshCache();
      refreshUsage();
    }, [refreshCache, refreshUsage]),
  );

  const files = downloadedFiles(downloads);
  const filesBytes = files.reduce((total, file) => total + file.receivedBytes, 0);
  const cacheBytes = cache?.payloadBytes ?? 0;
  const temporaryBytes = usage?.temporaryBytes ?? 0;
  const segments = [
    {
      id: "downloads",
      label: gt`Downloaded files`,
      bytes: downloadsSize(downloads),
      colorClassName: "bg-primary",
    },
    {
      id: "threads",
      label: gt`Offline threads`,
      bytes: cacheBytes,
      colorClassName: "bg-adaptive-emerald-600-400",
    },
    {
      id: "drafts",
      label: gt`Drafts and unsent messages`,
      bytes: usage?.draftBytes ?? 0,
      colorClassName: "bg-adaptive-amber-600-400",
    },
    {
      id: "temporary",
      label: gt`Temporary files`,
      bytes: temporaryBytes,
      colorClassName: "bg-foreground-muted",
    },
  ];

  const confirmRemoveFiles = () =>
    Dialog.confirm({
      title: gt`Remove all downloaded files?`,
      message: gt`This frees ${{ size: formatBytes(filesBytes) }}. You can download the files again from their threads.`,
      confirmText: gt`Remove files`,
      destructive: true,
      onConfirm: removeDownloadedFiles,
    });
  const confirmClearThreads = () =>
    Dialog.confirm({
      title: gt`Clear offline threads?`,
      message: gt`Threads load from your computers again when you open them. Drafts, connections and settings stay.`,
      confirmText: gt`Clear threads`,
      destructive: true,
      onConfirm: () => clearCache({ type: "all" }),
    });

  return (
    <SettingsScreen title={gt`Storage`}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        className="flex-1"
        contentContainerClassName="gap-6 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 18) + 18 }}
      >
        <StorageOverview segments={segments} freeBytes={usage?.freeBytes ?? null} />

        <SettingsSection title={gt`Downloaded files`} separated>
          {files.length > 0 ? (
            files.map((file) => (
              <DownloadedFileRow
                key={file.id}
                download={file}
                environmentLabel={
                  savedConnectionsById[file.environmentId]?.environmentLabel ?? null
                }
              />
            ))
          ) : (
            <Text className="p-4 text-base text-foreground-muted">
              <T>Files you download from threads are kept here until you delete them.</T>
            </Text>
          )}
        </SettingsSection>

        <SettingsSection
          title={gt`Free up space`}
          footer={gt`Drafts and unsent messages are never removed here.`}
        >
          <ListActionRow
            icon="trash"
            label={gt`Remove downloaded files`}
            detail={formatBytes(filesBytes)}
            tone="danger"
            disabled={files.length === 0}
            onPress={confirmRemoveFiles}
          />
          <ListActionRow
            icon="bubble.left.and.bubble.right"
            label={gt`Clear offline threads`}
            detail={formatBytes(cacheBytes)}
            disabled={cacheBytes === 0}
            loading={cacheClear.waiting}
            onPress={confirmClearThreads}
          />
          <ListActionRow
            icon="photo"
            label={gt`Clear temporary images`}
            disabled={temporaryBytes === 0}
            loading={temporaryClear.waiting}
            onPress={() => clearTemporary()}
          />
        </SettingsSection>
        {AsyncResult.isFailure(cacheClear) || AsyncResult.isFailure(temporaryClear) ? (
          <Text selectable className="px-2 text-sm text-danger-foreground">
            <T>Could not free the space. Try again after restarting the app.</T>
          </Text>
        ) : null}
      </ScrollView>
    </SettingsScreen>
  );
}

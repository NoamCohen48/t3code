import { readProviderConfigText } from "@t3tools/client-runtime/provider-instance-settings";
import { AuthProvidersManageScope } from "@t3tools/contracts/auth";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { CLAUDE_AUTO_COMPACT_OPTION_ID } from "@t3tools/shared/model";
import { useGT } from "gt-react-native";
import type { ReactNode } from "react";

import * as Dialog from "../../components/ui/Dialog";
import { useEnvironments } from "../../state/environments";
import { useEnvironmentScope } from "../../state/session";
import type { SettingsTarget } from "../settings/settings-environment-filter";
import { useProviderInstanceEditor } from "../settings/useProviderInstanceEditor";
import {
  accountCompactSizes,
  compactSizeLabel,
  withAccountCompactSize,
} from "./accountCompactSizes";

interface AccountCompactMenu {
  readonly label: string;
  readonly value: string;
  readonly choices: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly disabled: boolean;
    readonly selected: boolean;
    readonly onPress: () => void;
  }>;
}

interface AccountCompactOptionProps {
  readonly environmentId: EnvironmentId;
  readonly instanceId: ProviderInstanceId;
  readonly children: (menu: AccountCompactMenu) => ReactNode;
}

/** The Claude account's compaction size, for servers that don't offer one per thread. */
export function AccountCompactOption(props: AccountCompactOptionProps) {
  const { environments } = useEnvironments();
  const canManage = useEnvironmentScope(props.environmentId, AuthProvidersManageScope);
  const environment = environments.find(
    (entry): entry is SettingsTarget =>
      entry.environmentId === props.environmentId &&
      entry.connection.phase === "connected" &&
      entry.serverConfig !== null,
  );
  return environment && canManage ? (
    <ConnectedAccountCompactOption
      key={`${props.environmentId}:${props.instanceId}`}
      {...props}
      environment={environment}
    />
  ) : null;
}

function ConnectedAccountCompactOption(
  props: AccountCompactOptionProps & { readonly environment: SettingsTarget },
) {
  const gt = useGT();
  const { row, pending, saveNow } = useProviderInstanceEditor(
    props.environment,
    props.instanceId,
    null,
  );
  if (!row) return null;

  const instance = row.explicitInstance ?? { driver: row.driver };
  const current = readProviderConfigText(instance.config, CLAUDE_AUTO_COMPACT_OPTION_ID) ?? "";
  const label = (size: string) => (size === "" ? gt`Claude's default` : compactSizeLabel(size));

  const choose = (size: string) => {
    if (size === current) return;
    void Dialog.confirm({
      title: gt`Change the compaction size?`,
      message: gt`This applies to every thread that uses this Claude account, and stops replies that are running on it now.`,
      confirmText: gt`Change`,
      onConfirm: () => {
        void saveNow({ ...instance, config: withAccountCompactSize(instance.config, size) });
      },
    });
  };

  return props.children({
    label: gt`Compact after`,
    value: label(current),
    choices: accountCompactSizes(current).map((size) => ({
      id: size || "default",
      label: label(size),
      disabled: pending,
      selected: size === current,
      onPress: () => choose(size),
    })),
  });
}

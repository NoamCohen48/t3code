import { ProviderOptionSelection } from "@t3tools/contracts/model";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import { CLAUDE_AUTO_COMPACT_OPTION_ID } from "@t3tools/shared/model";
import * as Schema from "effect/Schema";

/** The options last set for each model, by provider instance and model slug. */
export const ModelOptionMemory = Schema.Record(
  Schema.String,
  Schema.Record(Schema.String, Schema.Array(ProviderOptionSelection)),
);
export type ModelOptionMemory = typeof ModelOptionMemory.Type;

/** What other threads can reuse from a thread's selection: its auto-compact window is its own. */
export function withoutThreadOptions(selection: ModelSelection): ModelSelection {
  if (!selection.options?.some(({ id }) => id === CLAUDE_AUTO_COMPACT_OPTION_ID)) return selection;
  const { options, ...rest } = selection;
  const shared = options.filter(({ id }) => id !== CLAUDE_AUTO_COMPACT_OPTION_ID);
  return shared.length > 0 ? { ...rest, options: shared } : rest;
}

/** Keeps a thread's own auto-compact window when it changes model. */
export function withThreadOptions(
  selection: ModelSelection,
  thread: ModelSelection | null | undefined,
): ModelSelection {
  const own = thread?.options?.find(({ id }) => id === CLAUDE_AUTO_COMPACT_OPTION_ID);
  return own === undefined || selection.options?.some(({ id }) => id === own.id)
    ? selection
    : { ...selection, options: [...(selection.options ?? []), own] };
}

export function rememberModelOptions(
  memory: ModelOptionMemory,
  selection: ModelSelection,
): ModelOptionMemory {
  const { instanceId, model, options } = withoutThreadOptions(selection);
  if (!options?.length) return memory;
  return { ...memory, [instanceId]: { ...memory[instanceId], [model]: options } };
}

export function withRememberedModelOptions<T extends ModelSelection>(
  memory: ModelOptionMemory,
  selection: T,
): T {
  const remembered = memory[selection.instanceId]?.[selection.model];
  return remembered === undefined ||
    JSON.stringify(remembered) === JSON.stringify(selection.options ?? [])
    ? selection
    : { ...selection, options: remembered };
}

/** Picking the thread's own model again without options keeps the ones stored on the thread. */
export function withStoredModelOptions(
  selection: ModelSelection,
  stored: ModelSelection,
): ModelSelection {
  return !selection.options?.length &&
    selection.instanceId === stored.instanceId &&
    selection.model === stored.model
    ? stored
    : selection;
}

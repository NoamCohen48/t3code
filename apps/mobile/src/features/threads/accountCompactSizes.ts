import { CLAUDE_AUTO_COMPACT_OPTION_ID } from "@t3tools/shared/model";

const SIZES = ["100000", "200000", "300000", "400000", "600000", "1000000"];

/** The sizes to offer, "" being Claude's own. A size typed in Settings is listed in its place. */
export function accountCompactSizes(current: string): readonly string[] {
  const sizes = current === "" || SIZES.includes(current) ? SIZES : [...SIZES, current];
  return ["", ...[...sizes].sort((a, b) => Number(a) - Number(b))];
}

export function compactSizeLabel(size: string): string {
  const tokens = Number(size);
  return tokens >= 1_000_000 ? `${tokens / 1_000_000}M` : `${tokens / 1000}K`;
}

export function withAccountCompactSize(config: unknown, size: string): Record<string, unknown> {
  const next: Record<string, unknown> =
    config !== null && typeof config === "object" ? { ...config } : {};
  if (size === "") delete next[CLAUDE_AUTO_COMPACT_OPTION_ID];
  else next[CLAUDE_AUTO_COMPACT_OPTION_ID] = size;
  return next;
}

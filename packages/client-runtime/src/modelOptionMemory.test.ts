import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { describe, expect, it } from "vite-plus/test";

import {
  rememberModelOptions,
  withoutThreadOptions,
  withRememberedModelOptions,
  withThreadOptions,
} from "./modelOptionMemory.ts";

const instanceId = ProviderInstanceId.make("claudeAgent");
const effort = { id: "effort", value: "high" };
const window = { id: "autoCompactWindow", value: "100000" };
const opus = { instanceId, model: "claude-opus-5-6" };
const sonnet = { instanceId, model: "claude-sonnet-5-6" };

describe("a thread's auto-compact window", () => {
  it("is not remembered for other threads", () => {
    const memory = rememberModelOptions({}, { ...opus, options: [effort, window] });
    expect(withRememberedModelOptions(memory, opus)).toEqual({ ...opus, options: [effort] });
    expect(withoutThreadOptions({ ...opus, options: [window] })).toEqual(opus);
  });

  it("stays with the thread when its model changes", () => {
    const thread = { ...opus, options: [effort, window] };
    expect(withThreadOptions(sonnet, thread)).toEqual({ ...sonnet, options: [window] });
    const own = { ...sonnet, options: [{ ...window, value: "default" }] };
    expect(withThreadOptions(own, thread)).toBe(own);
  });
});

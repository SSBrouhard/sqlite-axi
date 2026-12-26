import { installSessionStartHooks } from "axi-sdk-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setupCommand } from "../src/commands/setup.js";

// The real installer edits agent settings in the home directory, so it never runs here.
vi.mock("axi-sdk-js", async (original) => ({
  ...(await original<typeof import("axi-sdk-js")>()),
  installSessionStartHooks: vi.fn(),
}));

beforeEach(() => vi.mocked(installSessionStartHooks).mockClear());

describe("setup", () => {
  it.each([[[]], [["hook"]], [["hooks", "--dry-run"]], [["hooks", "claude"]]])(
    "refuses %j before it changes any settings",
    (args) => {
      expect(() => setupCommand(args)).toThrow(expect.objectContaining({ code: "VALIDATION_ERROR" }));
      expect(installSessionStartHooks).not.toHaveBeenCalled();
    },
  );

  it("installs the hooks with exactly `setup hooks`", () => {
    expect(setupCommand(["hooks"])).toEqual({ setup: "hooks installed or already up to date" });
    expect(installSessionStartHooks).toHaveBeenCalledExactlyOnceWith({ marker: "sqlite-axi", binaryNames: ["sqlite-axi"] });
  });
});

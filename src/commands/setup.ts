import { AxiError, installSessionStartHooks } from "axi-sdk-js";

export function setupCommand(args: string[]): Record<string, unknown> {
  // This changes agent settings, so nothing the caller added may be ignored.
  if (args.length !== 1 || args[0] !== "hooks") {
    throw new AxiError("setup accepts only `hooks`", "VALIDATION_ERROR", ["Run `sqlite-axi setup hooks`"]);
  }
  installSessionStartHooks({ marker: "sqlite-axi", binaryNames: ["sqlite-axi"] });
  return { setup: "hooks installed or already up to date" };
}

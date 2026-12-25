import { describe, expect, it } from "vitest";
import { checkFlags, parseFlags, parseLimit } from "../src/args.js";

describe("parseFlags", () => {
  it("splits positionals and flags, with --key value and --key=value", () => {
    const r = parseFlags(["users", "--limit", "5", "--db=app.db"]);
    expect(r.positionals).toEqual(["users"]);
    expect(r.flags).toEqual({ limit: "5", db: "app.db" });
  });

  it("treats names in the booleans list as boolean even before a value", () => {
    const r = parseFlags(["--full", "users"], ["full"]);
    expect(r.flags.full).toBe(true);
    expect(r.positionals).toEqual(["users"]);
  });

  it("treats everything after a bare -- as a positional", () => {
    const r = parseFlags(["--limit=2", "--", "--db=x", "users"]);
    expect(r.positionals).toEqual(["--db=x", "users"]);
    expect(r.flags).toEqual({ limit: "2" });
  });
});

describe("checkFlags", () => {
  const check = (...args: string[]) => () => checkFlags(parseFlags(args, ["full"]), ["db", "limit"], ["full"]);

  it.each([
    [["--full=false", "--full"], "--full does not take a value"],
    [["--limit=", "--limit=2"], "--limit needs a value"],
    [["--__proto__=x"], "unknown flag --__proto__"],
    [["--offset 1"], "unknown flag --offset 1"],
    [["--offset.1"], "unknown flag --offset.1"],
  ])("refuses %j", (args, message) => {
    expect(check(...args)).toThrow(expect.objectContaining({ code: "VALIDATION_ERROR", message }));
  });

  it("accepts the flags a command has", () => {
    expect(check("--full", "--limit", "2", "--db=a.db")).not.toThrow();
  });
});

describe("parseLimit", () => {
  it("clamps to [1, max] and falls back on invalid values", () => {
    expect(parseLimit("5", 10, 100)).toBe(5);
    expect(parseLimit("999", 10, 100)).toBe(100);
    expect(parseLimit(undefined, 10, 100)).toBe(10);
    expect(parseLimit("abc", 10, 100)).toBe(10);
    expect(parseLimit("10abc", 10, 100)).toBe(10);
    expect(parseLimit("1e9", 10, 100)).toBe(10);
  });
});

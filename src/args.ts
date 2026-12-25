import { AxiError } from "axi-sdk-js";
import { stripLeadingComments } from "./validate.js";

export interface ParsedArgs {
  positionals: string[];
  flags: Record<string, string | boolean>;
  /** Every flag as given, so a repeat cannot hide an earlier mistake from checkFlags. */
  given: [name: string, value: string | boolean][];
}

/**
 * Minimal flag parser. Supports `--key value`, `--key=value`, boolean `--flag`.
 * Names in `booleans` are always boolean even when followed by a non-flag token.
 * `--` ends the flags. An argument with SQL after a leading `--` comment line is a positional.
 */
export function parseFlags(args: string[], booleans: string[] = []): ParsedArgs {
  const positionals: string[] = [];
  const given: ParsedArgs["given"] = [];

  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === "--") {
      positionals.push(...args.slice(i + 1));
      break;
    }
    // A comment with nothing after it, such as "--offset 1", would silently vanish inside the SQL.
    const sqlAfterComment = token.includes("\n") && stripLeadingComments(token) !== "";
    if (!token.startsWith("--") || sqlAfterComment) {
      positionals.push(token);
      continue;
    }
    const body = token.slice(2);
    const eq = body.indexOf("=");
    if (eq !== -1) {
      given.push([body.slice(0, eq), body.slice(eq + 1)]);
      continue;
    }
    const next = args[i + 1];
    if (next !== undefined && !next.startsWith("--") && !booleans.includes(body)) {
      given.push([body, next]);
      i++;
    } else {
      given.push([body, true]);
    }
  }
  return { positionals, flags: Object.fromEntries(given), given };
}

/** Refuse flags a command does not have, so a filter or page the caller asked for is never dropped silently. */
export function checkFlags(
  { given }: ParsedArgs,
  valueFlags: string[],
  booleans: string[] = [],
): void {
  for (const [name, value] of given) {
    let problem: string | undefined;
    if (booleans.includes(name)) {
      if (value !== true) problem = `--${name} does not take a value`;
    } else if (!valueFlags.includes(name)) {
      problem = `unknown flag --${name}`;
    } else if (value === true || value === "") {
      problem = `--${name} needs a value`;
    }
    if (problem) {
      const known = [...valueFlags.map((flag) => `--${flag} <value>`), ...booleans.map((flag) => `--${flag}`)];
      throw new AxiError(problem, "VALIDATION_ERROR", [`Flags for this command: ${known.join(", ")}`]);
    }
  }
}

/** Parse a decimal `--limit` flag into a clamped positive integer. */
export function parseLimit(
  value: string | boolean | undefined,
  fallback: number,
  max: number,
): number {
  if (typeof value !== "string") return fallback;
  if (!/^\d+$/.test(value)) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

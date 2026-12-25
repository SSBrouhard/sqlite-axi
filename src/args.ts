import { AxiError } from "axi-sdk-js";

export interface ParsedArgs {
  positionals: string[];
  flags: Record<string, string | boolean>;
}

/**
 * Minimal flag parser. Supports `--key value`, `--key=value`, boolean `--flag`.
 * Names in `booleans` are always boolean even when followed by a non-flag token.
 * `--` ends the flags, and SQL that starts with a `--` comment is a positional.
 */
export function parseFlags(args: string[], booleans: string[] = []): ParsedArgs {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === "--") {
      positionals.push(...args.slice(i + 1));
      break;
    }
    if (!/^--[A-Za-z][\w-]*(=|$)/.test(token)) {
      positionals.push(token);
      continue;
    }
    const body = token.slice(2);
    const eq = body.indexOf("=");
    if (eq !== -1) {
      flags[body.slice(0, eq)] = body.slice(eq + 1);
      continue;
    }
    const next = args[i + 1];
    if (next !== undefined && !next.startsWith("--") && !booleans.includes(body)) {
      flags[body] = next;
      i++;
    } else {
      flags[body] = true;
    }
  }
  return { positionals, flags };
}

/** Refuse flags a command does not have, so a filter or page the caller asked for is never dropped silently. */
export function checkFlags(
  flags: ParsedArgs["flags"],
  valueFlags: string[],
  booleans: string[] = [],
): void {
  for (const [name, value] of Object.entries(flags)) {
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

import { PackValidationError } from "@lexiconlang/packs";

/** Structured CLI failures and their stable process exit codes. */
export type CliErrorCode = "internal" | "usage" | "unknown-id" | "pack";

/** Exit codes shared by all lexiconlang CLI commands. */
export const EXIT_CODES = {
  ok: 0,
  internal: 1,
  usage: 2,
  "unknown-id": 3,
  pack: 4,
} as const;

export class CliError extends Error {
  readonly code: CliErrorCode;

  constructor(code: CliErrorCode, message: string) {
    super(message);
    this.name = "CliError";
    this.code = code;
  }
}

export class UsageError extends CliError {
  constructor(message: string) {
    super("usage", message);
    this.name = "UsageError";
  }
}

export class UnknownIdError extends CliError {
  constructor(kind: string, id: string) {
    super("unknown-id", `unknown ${kind}: ${id}`);
    this.name = "UnknownIdError";
  }
}

export class PackError extends CliError {
  constructor(message: string) {
    super("pack", message);
    this.name = "PackError";
  }
}

/** Map any thrown value to the documented exit code. */
export function exitCodeFor(error: unknown): number {
  if (error instanceof CliError) return EXIT_CODES[error.code];
  if (error instanceof PackValidationError) return EXIT_CODES.pack;
  return EXIT_CODES.internal;
}

/** Print a failure to stderr and set process.exitCode from its mapped code. */
export function reportError(error: unknown): void {
  // A closed stdout pipe (e.g. `... | head`) is not a user-facing error.
  const code = isEpipe(error) ? EXIT_CODES.ok : exitCodeFor(error);
  if (!isEpipe(error)) console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = code;
}

function isEpipe(error: unknown): boolean {
  return error instanceof Error && (error as NodeJS.ErrnoException).code === "EPIPE";
}

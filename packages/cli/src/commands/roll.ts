import type { ParsedArgs } from "../args.js";
import { UnknownIdError, UsageError } from "../errors.js";
import {
  countOption,
  formatFoundry,
  formatRoll,
  resolveFormat,
  type RollDocument,
  type RollFormat,
  type RollRow,
} from "../format.js";
import { loadWorld } from "../world.js";

const FORMATS: readonly string[] = ["json", "md", "foundry"];

function valueOption(args: ParsedArgs, key: string, fallback?: string): string {
  const value = args.options[key];
  if (value === undefined) {
    if (fallback !== undefined) return fallback;
    throw new UsageError(`--${key} requires a value`);
  }
  if (typeof value !== "string" || value.length === 0) throw new UsageError(`--${key} requires a value`);
  return value;
}

/** Validate command shape and build the roll document (or the Foundry export). */
export async function rollResult(
  args: ParsedArgs,
): Promise<{ format: "foundry"; text: string } | { format: Exclude<RollFormat, "foundry">; doc: RollDocument }> {
  const id = args.positional[0];
  if (!id) throw new UsageError("usage: lexiconlang roll <tableId> [--seed <s>] [--count <n>] [--key <k>] [--pack-file <path>] [--json | --format json|md|foundry]");
  if (args.positional.length > 1) throw new UsageError(`unexpected argument: ${args.positional[1]}`);
  const format = resolveFormat(args, FORMATS, "roll") as RollFormat;
  // count/seed are validated even when foundry output ignores them, so bad
  // flags fail the same way in every format.
  const count = countOption(args);
  const seed = valueOption(args, "seed", "0");
  const key = valueOption(args, "key", "cli");

  const { world, table: findTable, tableOwner } = await loadWorld(args, seed);
  if (!world.tables().some((t) => t.id === id)) throw new UnknownIdError("table", id);

  if (format === "foundry") {
    // The export is the table itself, not a roll: it needs the raw manifest
    // table (weights/ranges) which `World` only exposes as a descriptor.
    const table = findTable(id);
    const owner = tableOwner(id);
    if (!table || !owner) throw new UnknownIdError("table", id);
    return { format: "foundry", text: formatFoundry(table, owner) };
  }

  // roll i derives from its own `item:i` child: independent of --count.
  const results: RollRow[] = [];
  for (let i = 0; i < count; i++) results.push(world.roll(id, key, i));
  return { format, doc: { seed, table: id, key, count, results } };
}

export async function runRoll(args: ParsedArgs): Promise<void> {
  const result = await rollResult(args);
  if (result.format === "foundry") {
    process.stdout.write(result.text);
    return;
  }
  process.stdout.write(formatRoll(result.format, result.doc));
}

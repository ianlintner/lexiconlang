import type { Json } from "@lexiconlang/packs";
import type { ParsedArgs } from "../args.js";
import { UnknownIdError, UsageError } from "../errors.js";
import {
  countOption,
  formatGenerate,
  resolveFormat,
  type GenerateDocument,
  type GenerateFormat,
} from "../format.js";
import { loadWorld } from "../world.js";

const FORMATS: readonly string[] = ["json", "md", "csv"];

/** An option that must be present with a string value (boolean `--flag` is a usage error). */
function valueOption(args: ParsedArgs, key: string, fallback?: string): string {
  const value = args.options[key];
  if (value === undefined) {
    if (fallback !== undefined) return fallback;
    throw new UsageError(`--${key} requires a value`);
  }
  if (typeof value !== "string" || value.length === 0) throw new UsageError(`--${key} requires a value`);
  return value;
}

/** Validate command shape and build the JSON document for `generate`. */
export async function generateResult(args: ParsedArgs): Promise<{ doc: GenerateDocument; format: GenerateFormat }> {
  const id = args.positional[0];
  if (!id) throw new UsageError("usage: lexiconlang generate <generatorId> [--seed <s>] [--count <n>] [--key <k>] [--pack-file <path>] [--json | --format json|md|csv]");
  if (args.positional.length > 1) throw new UsageError(`unexpected argument: ${args.positional[1]}`);
  const format = resolveFormat(args, FORMATS, "generate") as GenerateFormat;
  const count = countOption(args);
  const seed = valueOption(args, "seed", "0");
  const key = valueOption(args, "key", "cli");

  const { world } = await loadWorld(args, seed);
  if (!world.list().some((g) => g.id === id)) throw new UnknownIdError("generator", id);

  // Each item draws from its own derived context: result i is independent of
  // the requested count, so count 3 is always a prefix of count 5.
  const results: Json[] = [];
  for (let i = 0; i < count; i++) results.push(world.generateItem<Json>(id, key, i));
  return { doc: { seed, generator: id, key, count, results }, format };
}

export async function runGenerate(args: ParsedArgs): Promise<void> {
  const { doc, format } = await generateResult(args);
  process.stdout.write(formatGenerate(format, doc));
}

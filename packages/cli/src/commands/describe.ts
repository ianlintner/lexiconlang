import type { Json, TableDescriptor } from "@lexiconlang/packs";
import type { ParsedArgs } from "../args.js";
import { UnknownIdError, UsageError } from "../errors.js";
import { loadWorld } from "../world.js";
import { stringOption } from "./list.js";

export interface DescribeResult {
  kind: "generator" | "table";
  id: string;
  pack?: string;
  version?: string;
  engine?: string;
  profile?: string;
  tags?: readonly string[];
  input?: string;
  output?: string;
  portable?: boolean;
  description?: string;
  mode?: TableDescriptor["mode"];
  entries?: number;
  example: Json;
}

/** Resolve a generator or table id and produce its example with a stable key order. */
export async function describeResult(args: ParsedArgs): Promise<DescribeResult> {
  const id = args.positional[0];
  if (!id) throw new UsageError("usage: lexiconlang describe <id> [--seed <s>] [--pack-file <path>] [--json]");
  const seed = stringOption(args, "seed") ?? "example";
  const { world } = await loadWorld(args, seed);
  const table = world.tables().find((t) => t.id === id);
  if (table) {
    return {
      kind: "table",
      id: table.id,
      pack: table.pack,
      mode: table.mode,
      entries: table.entries,
      example: world.roll(id, "example") as unknown as Json,
    };
  }
  const generator = world.list().find((g) => g.id === id);
  if (!generator) throw new UnknownIdError("generator or table", id);
  return {
    kind: "generator",
    id: generator.id,
    pack: generator.pack,
    version: generator.version,
    engine: generator.engine,
    profile: generator.profile,
    tags: generator.tags,
    input: generator.input,
    output: generator.output,
    portable: generator.portable,
    description: generator.description,
    example: world.generate<Json>(id, "example"),
  };
}

export async function runDescribe(args: ParsedArgs): Promise<void> {
  const result = await describeResult(args);
  if (args.options["json"] === true) {
    process.stdout.write(JSON.stringify(result) + "\n");
    return;
  }
  console.log(`${result.kind}: ${result.id}`);
  for (const [key, value] of Object.entries(result)) {
    if (key === "kind" || key === "id" || key === "example") continue;
    console.log(`  ${key}: ${JSON.stringify(value)}`);
  }
  console.log(`  example: ${JSON.stringify(result.example)}`);
}

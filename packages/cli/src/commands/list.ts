import type { GeneratorDescriptor, TableDescriptor } from "@lexiconlang/packs";
import type { ParsedArgs } from "../args.js";
import { UnknownIdError, UsageError } from "../errors.js";
import { loadWorld } from "../world.js";

export interface ListResult {
  packs: { id: string; version: string; generators: number; tables: number }[];
  generators: GeneratorDescriptor[];
  tables: TableDescriptor[];
}

/** Build the catalog listing (optionally filtered to one pack id). */
export async function listResult(args: ParsedArgs): Promise<ListResult> {
  const packFilter = stringOption(args, "pack");
  const { world, manifests } = await loadWorld(args, "example");
  const descriptors = world.list();
  const tables = world.tables();

  if (packFilter !== undefined && !manifests.some((m) => m.id === packFilter)) {
    throw new UnknownIdError("pack", packFilter);
  }
  const generators = descriptors
    .filter((d) => packFilter === undefined || d.pack === packFilter)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((d) => ({ ...d, tags: [...d.tags] }));
  const filteredTables = tables
    .filter((t) => packFilter === undefined || t.pack === packFilter)
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id));

  const packs = manifests
    .filter((m) => packFilter === undefined || m.id === packFilter)
    .map((m) => ({
      id: m.id,
      version: m.version,
      generators: descriptors.filter((d) => d.pack === m.id).length,
      tables: tables.filter((t) => t.pack === m.id).length,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  return { packs, generators, tables: filteredTables };
}

export async function runList(args: ParsedArgs): Promise<void> {
  const result = await listResult(args);
  if (args.options["json"] === true) {
    process.stdout.write(JSON.stringify(result) + "\n");
    return;
  }
  for (const pack of result.packs) {
    console.log(`${pack.id}@${pack.version}`);
    const gens = result.generators.filter((g) => g.pack === pack.id).map((g) => g.id);
    const tabs = result.tables.filter((t) => t.pack === pack.id).map((t) => t.id);
    console.log(`  generators (${gens.length}):`);
    for (const id of gens) console.log(`    ${id}`);
    console.log(`  tables (${tabs.length}):`);
    for (const id of tabs) console.log(`    ${id}`);
  }
}

export function stringOption(args: ParsedArgs, key: string): string | undefined {
  const value = args.options[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length === 0) throw new UsageError(`--${key} requires a value`);
  return value;
}

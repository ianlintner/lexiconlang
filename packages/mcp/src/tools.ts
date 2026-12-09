import { createContext, type Context } from "@lexiconlang/core";
import { BASE_SLUGS, cultureFor } from "@lexiconlang/bases";
import { builtinManifests, createBuiltinWorld, EXCLUDED_BUILTIN_PACK_IDS } from "@lexiconlang/catalog";
import { buildLexicon, coreMeanings, generateName } from "@lexiconlang/language";
import { loadPack, PackValidationError, type Json, type LoadedPack, type World } from "@lexiconlang/packs";
import { loadPackFile } from "@lexiconlang/packs/node";

/** Stable error codes surfaced as MCP tool errors. */
export type ToolErrorCode = "USAGE" | "UNKNOWN_ID" | "PACK_INVALID" | "INTERNAL";

export class ToolError extends Error {
  readonly code: ToolErrorCode;

  constructor(code: ToolErrorCode, message: string) {
    super(message);
    this.name = "ToolError";
    this.code = code;
  }
}

export type ToolInput = Record<string, unknown>;
export type ToolResult = Record<string, unknown>;

export interface ToolSessionOptions {
  /** Root that path-based pack loads may not escape. Default: process cwd. */
  packRoot?: string;
}

/** A server session: built-in world plus third-party packs installed in load order. */
export interface ToolSession {
  call(name: string, input?: ToolInput): Promise<ToolResult>;
  readonly loadedPacks: readonly LoadedPack[];
}

function stringArg(input: ToolInput, name: string, fallback?: string): string {
  const value = input[name];
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== "string" || value.length === 0) {
    throw new ToolError("USAGE", `${name} must be a non-empty string`);
  }
  return value;
}

function optionalString(input: ToolInput, name: string): string | undefined {
  if (input[name] === undefined) return undefined;
  return stringArg(input, name);
}

function boundedInt(input: ToolInput, name: string, fallback: number, min: number, max: number): number {
  const value = input[name];
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new ToolError("USAGE", `${name} must be an integer between ${min} and ${max}`);
  }
  return value;
}

/** Build a fresh world for one call, with session packs installed in load order. */
function worldFor(seed: string, loadedPacks: readonly LoadedPack[]): World {
  const world = createBuiltinWorld({ seed });
  for (const pack of loadedPacks) world.use(pack);
  return world;
}

function packIds(loadedPacks: readonly LoadedPack[]): string[] {
  const ids = new Set<string>();
  for (const manifest of builtinManifests()) ids.add(manifest.id);
  for (const id of EXCLUDED_BUILTIN_PACK_IDS) ids.add(id);
  for (const pack of loadedPacks) ids.add(pack.manifest.id);
  return [...ids].sort((a, b) => a.localeCompare(b));
}

function listPacks(world: World, loadedPacks: readonly LoadedPack[]): ToolResult {
  const ids = packIds(loadedPacks);
  const generators = world.list();
  const tables = world.tables();
  return {
    packs: ids.map((id) => ({
      id,
      version: loadedPacks.find((p) => p.manifest.id === id)?.manifest.version
        ?? builtinManifests().find((m) => m.id === id)?.version ?? "0.0.0",
      generators: generators.filter((g) => g.pack === id).length,
      tables: tables.filter((t) => t.pack === id).length,
    })),
  };
}

function listGenerators(world: World, loadedPacks: readonly LoadedPack[], input: ToolInput): ToolResult {
  const pack = optionalString(input, "pack");
  if (pack !== undefined && !packIds(loadedPacks).includes(pack)) {
    throw new ToolError("UNKNOWN_ID", `unknown pack: ${pack}`);
  }
  return {
    generators: world.list()
      .filter((g) => pack === undefined || g.pack === pack)
      .map((g) => ({ ...g, tags: [...g.tags] })),
  };
}

function listTables(world: World, loadedPacks: readonly LoadedPack[], input: ToolInput): ToolResult {
  const pack = optionalString(input, "pack");
  if (pack !== undefined && !packIds(loadedPacks).includes(pack)) {
    throw new ToolError("UNKNOWN_ID", `unknown pack: ${pack}`);
  }
  return { tables: world.tables().filter((t) => pack === undefined || t.pack === pack) };
}

/** Same shape as `lexiconlang describe --json`; no outputSchema is defined in the repo. */
function describe(world: World, id: string, seed: string): ToolResult {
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
  if (!generator) throw new ToolError("UNKNOWN_ID", `unknown generator or table: ${id}`);
  return {
    kind: "generator",
    id: generator.id,
    pack: generator.pack,
    version: generator.version,
    engine: generator.engine,
    profile: generator.profile,
    tags: [...generator.tags],
    input: generator.input,
    output: generator.output,
    portable: generator.portable,
    description: generator.description,
    example: world.generate<Json>(id, "example"),
  };
}

function results(values: readonly unknown[], id: string, seed: string, key: string, prefix: "generator" | "table"): ToolResult {
  return {
    seed,
    generator: id,
    key,
    count: values.length,
    results: values.map((value, index) => ({
      value,
      index,
      path: `${prefix}:${id}/key:${key}/item:${index}`,
    })),
  };
}

function generation(world: World, id: string, seed: string, key: string, count: number, table: boolean): ToolResult {
  if (table) {
    if (!world.tables().some((t) => t.id === id)) throw new ToolError("UNKNOWN_ID", `unknown table: ${id}`);
  } else if (!world.list().some((g) => g.id === id) && !world.registry.has(id)) {
    throw new ToolError("UNKNOWN_ID", `unknown generator: ${id}`);
  }
  const values: unknown[] = [];
  for (let i = 0; i < count; i++) {
    values.push(table ? world.roll(id, key, i) : world.generateItem(id, key, i));
  }
  return results(values, id, seed, key, table ? "table" : "generator");
}

/** Meaning ids are stable and alphabetically sorted for deterministic output. */
function buildLanguage(base: string, seed: string, words: number, names: number): ToolResult {
  if (!(BASE_SLUGS as readonly string[]).includes(base)) {
    throw new ToolError("USAGE", `unknown base: ${base} (expected one of ${BASE_SLUGS.join(", ")})`);
  }
  const manifest = builtinManifests().find((m) => m.id === `lexiconlang.bases.${base}`);
  const baseData = manifest?.bases?.[0];
  if (!baseData) throw new ToolError("INTERNAL", `base data missing for ${base}`);
  const culture = cultureFor(baseData, [coreMeanings]);
  const root = createContext({ seed });
  const lexicon = buildLexicon(culture, root.child("lexicon"));
  const meanings = lexicon.materialize();
  const orderedIds = [...meanings.keys()].sort((a, b) => a.localeCompare(b)).slice(0, words);
  if (orderedIds.length < words) {
    throw new ToolError("USAGE", `base ${base} has only ${orderedIds.length} meanings; requested ${words}`);
  }
  return {
    base,
    seed,
    lexicon: orderedIds.map((meaning) => ({ meaning, form: meanings.get(meaning)! })),
    names: Array.from({ length: names }, (_, i) => {
      const name = generateName(culture, "given", root.child("names").child(`item:${i}`));
      return { form: name.form, translation: name.translation, path: `names/item:${i}` };
    }),
  };
}

async function loadPackInto(input: ToolInput, loadedPacks: LoadedPack[], packRoot: string): Promise<ToolResult> {
  const json = optionalString(input, "json");
  const path = optionalString(input, "path");
  if ((json === undefined) === (path === undefined)) {
    throw new ToolError("USAGE", "load_pack requires exactly one of json or path");
  }
  let pack: LoadedPack;
  try {
    pack = json !== undefined
      ? await loadPack(json, { root: packRoot })
      : await loadPackFile(path!, { root: packRoot });
  } catch (error) {
    if (error instanceof PackValidationError || error instanceof SyntaxError) {
      throw new ToolError("PACK_INVALID", error.message);
    }
    if (error instanceof Error && "code" in error && (error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new ToolError("PACK_INVALID", error.message);
    }
    throw new ToolError("PACK_INVALID", error instanceof Error ? error.message : String(error));
  }
  // Validate installability before committing the pack to the session. World
  // installation rejects duplicate/conflicting pack ids and resource collisions;
  // without this preflight a rejected pack would poison every later call.
  try {
    worldFor("example", [...loadedPacks, pack]);
  } catch (error) {
    throw new ToolError("PACK_INVALID", error instanceof Error ? error.message : String(error));
  }
  loadedPacks.push(pack);
  return {
    id: pack.manifest.id,
    version: pack.manifest.version,
    generators: pack.manifest.generators.map((g) => g.id),
    tables: pack.manifest.tables.map((t) => t.id),
  };
}

/** Pure tool handlers; the MCP layer only serializes these results. */
export function createToolSession(options: ToolSessionOptions = {}): ToolSession {
  const loadedPacks: LoadedPack[] = [];
  const packRoot = options.packRoot ?? process.cwd();

  return {
    loadedPacks,
    async call(name: string, input: ToolInput = {}): Promise<ToolResult> {
      try {
        if (!input || typeof input !== "object" || Array.isArray(input)) {
          throw new ToolError("USAGE", "input must be an object");
        }
        switch (name) {
          case "list_packs": {
            const world = worldFor("example", loadedPacks);
            return listPacks(world, loadedPacks);
          }
          case "list_generators": {
            const world = worldFor("example", loadedPacks);
            return listGenerators(world, loadedPacks, input);
          }
          case "list_tables": {
            const world = worldFor("example", loadedPacks);
            return listTables(world, loadedPacks, input);
          }
          case "describe_generator": {
            const world = worldFor(stringArg(input, "seed", "example"), loadedPacks);
            return describe(world, stringArg(input, "id"), stringArg(input, "seed", "example"));
          }
          case "generate": {
            const id = stringArg(input, "id");
            const seed = stringArg(input, "seed");
            const key = stringArg(input, "key", "mcp");
            const count = boundedInt(input, "count", 1, 1, 100);
            return generation(worldFor(seed, loadedPacks), id, seed, key, count, false);
          }
          case "roll_table": {
            const id = stringArg(input, "id");
            const seed = stringArg(input, "seed");
            const key = stringArg(input, "key", "mcp");
            const count = boundedInt(input, "count", 1, 1, 100);
            return generation(worldFor(seed, loadedPacks), id, seed, key, count, true);
          }
          case "build_language": {
            return buildLanguage(
              stringArg(input, "base"),
              stringArg(input, "seed"),
              boundedInt(input, "words", 20, 1, 200),
              boundedInt(input, "names", 10, 1, 50),
            );
          }
          case "load_pack":
            return loadPackInto(input, loadedPacks, packRoot);
          default:
            throw new ToolError("USAGE", `unknown tool: ${name}`);
        }
      } catch (error) {
        if (error instanceof ToolError) throw error;
        if (error instanceof PackValidationError) throw new ToolError("PACK_INVALID", error.message);
        throw new ToolError("INTERNAL", error instanceof Error ? error.message : String(error));
      }
    },
  };
}

/** Narrow a helper type for tests and the SDK layer. */
export type ToolContext = Context;

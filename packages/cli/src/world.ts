import { BUILTIN_MANIFESTS, EXCLUDED_BUILTIN_PACK_IDS, createBuiltinWorld } from "@lexiconlang/catalog";
import modernPack from "@lexiconlang/modern/pack.json" with { type: "json" };
import { loadPackFile } from "@lexiconlang/packs/node";
import { PackValidationError, type World } from "@lexiconlang/packs";
import { dirname, resolve } from "node:path";
import type { ParsedArgs } from "./args.js";
import { PackError, UsageError } from "./errors.js";

export interface CliWorld {
  world: World;
  /** Manifests installed in the world, in catalog order (external pack last). */
  manifests: readonly { id: string; version: string }[];
}

/** Build a world from the built-in catalog plus an optional third-party pack. */
export async function loadWorld(args: ParsedArgs, seed: string): Promise<CliWorld> {
  let world: World;
  try {
    world = createBuiltinWorld({ seed });
  } catch (error) {
    throw toPackError(error);
  }
  const manifests: { id: string; version: string }[] = BUILTIN_MANIFESTS.map(({ id, version }) => ({ id, version }));
  // Catalog-excluded legacy bundles are still discoverable via `list`: they
  // have no v1 descriptors, so their generator/table counts are zero. Their
  // versions come from the shipped manifests, keyed by id (not one shared
  // version, so adding another excluded id cannot mislabel it).
  const excludedVersions = new Map<string, string>([[
    "lexiconlang.modern",
    (modernPack as unknown as { version: string }).version,
  ]]);
  for (const id of EXCLUDED_BUILTIN_PACK_IDS) manifests.push({ id, version: excludedVersions.get(id) ?? "0.0.0" });

  const packFile = args.options["pack-file"];
  if (packFile !== undefined && typeof packFile !== "string") throw new UsageError("--pack-file requires a path");
  if (typeof packFile === "string") {
    if (!packFile.endsWith(".pack.json")) throw new UsageError("--pack-file must point to a *.pack.json file");
    // Trusted root is the pack file's own directory: paths may live anywhere
    // on disk, while asset/dependency paths still cannot escape that root.
    const root = dirname(resolve(packFile));
    try {
      const pack = await loadPackFile(resolve(packFile), { root });
      world.use(pack);
      manifests.push({ id: pack.manifest.id, version: pack.manifest.version });
    } catch (error) {
      throw toPackError(error);
    }
  }
  return { world, manifests };
}

function toPackError(error: unknown): PackError {
  if (error instanceof PackValidationError) {
    return new PackError(error.message);
  }
  if (error instanceof PackError) return error;
  // A missing/unreadable --pack-file is a pack load failure, not an internal error.
  if (error instanceof Error && (error as NodeJS.ErrnoException).code) {
    return new PackError(`pack load failed: ${error.message}`);
  }
  throw error;
}

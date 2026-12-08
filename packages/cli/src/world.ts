import { BUILTIN_MANIFESTS, EXCLUDED_BUILTIN_PACK_IDS, createBuiltinWorld } from "@lexiconlang/catalog";
import modernPack from "@lexiconlang/modern/pack.json" with { type: "json" };
import { loadPackFile } from "@lexiconlang/packs/node";
import { PackValidationError, type World } from "@lexiconlang/packs";
import { resolve } from "node:path";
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
  // have no v1 descriptors, so their generator/table counts are zero.
  for (const id of EXCLUDED_BUILTIN_PACK_IDS) manifests.push({ id, version: modernPack.version });

  const packFile = args.options["pack-file"];
  if (packFile !== undefined && typeof packFile !== "string") throw new UsageError("--pack-file requires a path");
  if (typeof packFile === "string") {
    if (!packFile.endsWith(".pack.json")) throw new UsageError("--pack-file must point to a *.pack.json file");
    const root = resolve(".");
    try {
      const pack = await loadPackFile(packFile, { root });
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
  throw error;
}

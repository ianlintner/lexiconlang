import type { Seed } from "@lexiconlang/core";
import { createWorld, type World } from "@lexiconlang/packs";
import { BUILTIN_MANIFESTS, BUILTIN_PACK_IDS, EXCLUDED_BUILTIN_PACK_IDS, builtinManifests, builtinPacks } from "./manifests.js";

export type { LoadedPack, PackManifestV1, World } from "@lexiconlang/packs";
export { BUILTIN_MANIFESTS, BUILTIN_PACK_IDS, EXCLUDED_BUILTIN_PACK_IDS, builtinManifests, builtinPacks };

/** Options for {@link createBuiltinWorld}. */
export interface CreateBuiltinWorldOptions {
  seed: Seed;
}

/**
 * Create a world with every built-in pack installed in catalog order.
 * Dependencies precede dependants (all base packs come first).
 */
export function createBuiltinWorld(options: CreateBuiltinWorldOptions): World {
  const world = createWorld({ seed: options.seed });
  for (const pack of builtinPacks()) world.use(pack);
  return world;
}

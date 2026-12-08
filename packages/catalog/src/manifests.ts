/**
 * The built-in pack catalog.
 *
 * Manifests are imported through their published package specifiers so the
 * catalog can run in a browser (no `node:*` modules, no filesystem reads).
 * The order here is the public, documented catalog order:
 *  - base packs in `BASE_SLUGS` order
 *  - genre packs alphabetically by pack id
 */
import norse from "@lexiconlang/bases/data/norse/norse.pack.json" with { type: "json" };
import celtic from "@lexiconlang/bases/data/celtic/celtic.pack.json" with { type: "json" };
import latin from "@lexiconlang/bases/data/latin/latin.pack.json" with { type: "json" };
import greek from "@lexiconlang/bases/data/greek/greek.pack.json" with { type: "json" };
import japanese from "@lexiconlang/bases/data/japanese/japanese.pack.json" with { type: "json" };
import arabic from "@lexiconlang/bases/data/arabic/arabic.pack.json" with { type: "json" };
import slavic from "@lexiconlang/bases/data/slavic/slavic.pack.json" with { type: "json" };
import oldEnglish from "@lexiconlang/bases/data/old-english/old-english.pack.json" with { type: "json" };
import persian from "@lexiconlang/bases/data/persian/persian.pack.json" with { type: "json" };
import sanskrit from "@lexiconlang/bases/data/sanskrit/sanskrit.pack.json" with { type: "json" };
import mandarin from "@lexiconlang/bases/data/mandarin/mandarin.pack.json" with { type: "json" };
import nahuatl from "@lexiconlang/bases/data/nahuatl/nahuatl.pack.json" with { type: "json" };
import yoruba from "@lexiconlang/bases/data/yoruba/yoruba.pack.json" with { type: "json" };
import polynesian from "@lexiconlang/bases/data/polynesian/polynesian.pack.json" with { type: "json" };
import ancientEgyptian from "@lexiconlang/bases/data/ancient-egyptian/ancient-egyptian.pack.json" with { type: "json" };
import finnish from "@lexiconlang/bases/data/finnish/finnish.pack.json" with { type: "json" };

import cyberpunk from "@lexiconlang/cyberpunk/pack.json" with { type: "json" };
import espionage from "@lexiconlang/espionage/pack.json" with { type: "json" };
import fantasy from "@lexiconlang/fantasy/pack.json" with { type: "json" };
import grimdark from "@lexiconlang/grimdark/pack.json" with { type: "json" };
import historicalMedieval from "@lexiconlang/historical-medieval/pack.json" with { type: "json" };
import horror from "@lexiconlang/horror/pack.json" with { type: "json" };
import mythology from "@lexiconlang/mythology/pack.json" with { type: "json" };
import pirates from "@lexiconlang/pirates/pack.json" with { type: "json" };
import postapoc from "@lexiconlang/postapoc/pack.json" with { type: "json" };
import steampunk from "@lexiconlang/steampunk/pack.json" with { type: "json" };
import supers from "@lexiconlang/supers/pack.json" with { type: "json" };
import weirdWest from "@lexiconlang/weird-west/pack.json" with { type: "json" };
import wuxia from "@lexiconlang/wuxia/pack.json" with { type: "json" };

import { definePack, type LoadedPack, type PackManifestV1 } from "@lexiconlang/packs";

/** Base manifests in the published `BASE_SLUGS` order. */
const BASE_MANIFESTS: readonly PackManifestV1[] = [
  norse, celtic, latin, greek, japanese, arabic, slavic, oldEnglish,
  persian, sanskrit, mandarin, nahuatl, yoruba, polynesian, ancientEgyptian,
  finnish,
] as unknown as readonly PackManifestV1[];

/**
 * Shipped manifests deliberately excluded from the catalog.
 *
 * `@lexiconlang/modern`'s `modern.pack.json` is a legacy data bundle, not a
 * v1 pack manifest: it has `givenMale`/`grammars` fields instead of the
 * required `cultures`/`generators`/`tables`/... sections, so `definePack`
 * rejects it. It remains a runtime generator package and is excluded here
 * rather than silently dropped.
 */
export const EXCLUDED_BUILTIN_PACK_IDS: readonly string[] = ["lexiconlang.modern"];

/** Genre manifests, alphabetically by pack id. */
const GENRE_MANIFESTS: readonly PackManifestV1[] = [
  cyberpunk, espionage, fantasy, grimdark, historicalMedieval, horror,
  mythology, pirates, postapoc, steampunk, supers, weirdWest, wuxia,
] as unknown as readonly PackManifestV1[];

/** All shipped built-in manifests, in catalog order. */
export const BUILTIN_MANIFESTS: readonly PackManifestV1[] = [...BASE_MANIFESTS, ...GENRE_MANIFESTS];

/** The published catalog order as pack ids. */
export const BUILTIN_PACK_IDS: readonly string[] = BUILTIN_MANIFESTS.map((m) => m.id);

/** All shipped built-in manifests in catalog order (frozen, stable array). */
export function builtinManifests(): readonly PackManifestV1[] {
  return BUILTIN_MANIFESTS;
}

let cachedPacks: readonly LoadedPack[] | undefined;

/** All built-in packs, validated once and memoized. */
export function builtinPacks(): readonly LoadedPack[] {
  if (!cachedPacks) cachedPacks = BUILTIN_MANIFESTS.map((manifest) => definePack(manifest));
  return cachedPacks;
}

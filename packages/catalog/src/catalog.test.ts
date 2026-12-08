import { describe, expect, it } from "vitest";
import { EXCLUDED_BUILTIN_PACK_IDS, builtinManifests, builtinPacks, createBuiltinWorld } from "./index.js";

describe("@lexiconlang/catalog", () => {
  const manifests = builtinManifests();

  it("aggregates every shipped built-in manifest", () => {
    expect(manifests.length).toBeGreaterThanOrEqual(29);
    expect(builtinPacks().length).toBe(manifests.length);
    expect(builtinPacks()).toBe(builtinPacks()); // memoized
    const ids = manifests.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Catalog order: bases in BASE_SLUGS order, then genre packs by id.
    expect(ids.slice(0, 16)).toEqual([
      "lexiconlang.bases.norse", "lexiconlang.bases.celtic", "lexiconlang.bases.latin",
      "lexiconlang.bases.greek", "lexiconlang.bases.japanese", "lexiconlang.bases.arabic",
      "lexiconlang.bases.slavic", "lexiconlang.bases.old-english", "lexiconlang.bases.persian",
      "lexiconlang.bases.sanskrit", "lexiconlang.bases.mandarin", "lexiconlang.bases.nahuatl",
      "lexiconlang.bases.yoruba", "lexiconlang.bases.polynesian", "lexiconlang.bases.ancient-egyptian",
      "lexiconlang.bases.finnish",
    ]);
    expect(ids.slice(16)).toEqual([...ids.slice(16)].sort());
  });

  it("excludes the legacy modern data bundle explicitly", () => {
    expect(EXCLUDED_BUILTIN_PACK_IDS).toEqual(["lexiconlang.modern"]);
    expect(manifests.some((m) => m.id === "lexiconlang.modern")).toBe(false);
  });

  it("loads all built-in manifests into one world without ID collisions", () => {
    const world = createBuiltinWorld({ seed: "1" });
    expect(world.list().length).toBeGreaterThan(0);
    const descriptors = world.list();
    expect(new Set(descriptors.map((d) => d.id)).size).toBe(descriptors.length);
    // Every generator declared by the manifests is present in the world.
    const declared = new Set(manifests.flatMap((m) => m.generators.map((g) => g.id)));
    for (const id of declared) expect(descriptors.some((d) => d.id === id)).toBe(true);
  });

  it("exposes tables, including the pirates sea-encounter table", () => {
    const world = createBuiltinWorld({ seed: "1" });
    const tables = world.tables();
    expect(tables.length).toBeGreaterThan(0);
    expect(tables).toContainEqual({
      id: "lexiconlang.pirates/table/sea-encounter",
      pack: "lexiconlang.pirates",
      mode: expect.any(String),
      entries: expect.any(Number),
    });
    const roll = world.roll("lexiconlang.pirates/table/sea-encounter", "k");
    expect(roll.table).toBe("lexiconlang.pirates/table/sea-encounter");
    expect(typeof roll.text).toBe("string");
    expect(JSON.stringify(roll)).toBe(JSON.stringify(createBuiltinWorld({ seed: "1" }).roll("lexiconlang.pirates/table/sea-encounter", "k")));
  });

  it("generates pirates ship names deterministically", () => {
    const first = createBuiltinWorld({ seed: "1" }).generate("lexiconlang.pirates/generator/ship-name", "k");
    const second = createBuiltinWorld({ seed: "1" }).generate("lexiconlang.pirates/generator/ship-name", "k");
    expect(first).toEqual(second);
    expect(JSON.stringify(first)).toBeTruthy();
  });
});

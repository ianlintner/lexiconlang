import { describe, expect, it } from "vitest";
import { createWorld, definePack, PackValidationError } from "./index.js";
import type { PackManifestV1 } from "./types.js";

function tableManifest(): PackManifestV1 {
  return {
    formatVersion: 1,
    id: "test.tables",
    version: "1.0.0",
    license: "CC0-1.0",
    description: "Deterministic table API test pack",
    provenance: [],
    depends: [],
    extends: [],
    requires: ["tables-v1"],
    cultures: [],
    meaningPacks: [],
    grammars: [],
    tables: [
      {
        id: "test.tables/table/weighted",
        mode: "weighted",
        entries: ["a", "b", "c"].map((key) => ({ key, weight: 1, result: { type: "text", text: key } })),
      },
      {
        id: "test.tables/table/dice",
        mode: "dice",
        dice: { count: 1, sides: 4, modifier: 0 },
        entries: [1, 2, 3, 4].map((n) => ({ key: `face-${n}`, range: [n, n] as const, result: { type: "text", text: `face-${n}` } })),
      },
    ],
    corpora: [],
    markovModels: [],
    generators: [],
  };
}

const makeWorld = () => createWorld({ seed: "table-seed" }).use(definePack(tableManifest()));

describe("World table API", () => {
  it("describes all installed tables sorted by id", () => {
    expect(makeWorld().tables()).toEqual([
      { id: "test.tables/table/dice", pack: "test.tables", mode: "dice", entries: 4 },
      { id: "test.tables/table/weighted", pack: "test.tables", mode: "weighted", entries: 3 },
    ]);
  });

  it("is deterministic for the same seed and key, independent of call order", () => {
    const first = makeWorld();
    const second = makeWorld();
    const keyA = JSON.stringify(first.roll("test.tables/table/weighted", "alpha"));
    const keyB = JSON.stringify(first.roll("test.tables/table/weighted", "beta"));
    expect(JSON.stringify(second.roll("test.tables/table/weighted", "beta"))).toBe(keyB);
    expect(JSON.stringify(second.roll("test.tables/table/weighted", "alpha"))).toBe(keyA);
    // An unrelated call in between must not advance the derived stream.
    first.roll("test.tables/table/dice", "noise");
    expect(JSON.stringify(first.roll("test.tables/table/weighted", "alpha"))).toBe(keyA);
    // Different keys derive different streams.
    expect(keyA).not.toBe(keyB);
  });

  it("derives a separate stream for each index", () => {
    const world = makeWorld();
    const at0 = JSON.stringify(world.roll("test.tables/table/weighted", "k", 0));
    const at1 = JSON.stringify(world.roll("test.tables/table/weighted", "k", 1));
    const again = makeWorld();
    expect(JSON.stringify(again.roll("test.tables/table/weighted", "k", 1))).toBe(at1);
    expect(JSON.stringify(again.roll("test.tables/table/weighted", "k", 0))).toBe(at0);
    expect(at0).not.toBe(JSON.stringify(world.roll("test.tables/table/weighted", "k")));
  });

  it("throws a REFERENCE PackValidationError for an unknown table id", () => {
    try {
      makeWorld().roll("test.tables/table/missing", "k");
      throw new Error("expected roll to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(PackValidationError);
      expect((error as PackValidationError).diagnostics[0]?.code).toBe("REFERENCE");
    }
  });
});

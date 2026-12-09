import { describe, expect, it } from "vitest";
import { createToolSession, ToolError, type ToolInput, type ToolSession } from "./tools.js";

const FIXTURE_GENERATOR = "mcp.test.fixture/generator/harbor-sign";
const FIXTURE_TABLE = "mcp.test.fixture/table/harbor";
const KNOWN_GENERATOR = "lexiconlang.pirates/generator/ship-name";
const KNOWN_TABLE = "lexiconlang.pirates/table/sea-encounter";

function session(): ToolSession {
  return createToolSession({ packRoot: process.cwd() });
}

async function call(name: string, input: ToolInput = {}) {
  const s = session();
  return { s, result: await s.call(name, input) };
}

describe("MCP tool handlers", () => {
  it("lists built-in packs with counts", async () => {
    const { result } = await call("list_packs");
    const packs = result.packs as readonly { id: string; generators: number; tables: number }[];
    expect(packs.length).toBeGreaterThanOrEqual(30);
    expect(packs.find((p) => p.id === "lexiconlang.pirates")!.generators).toBeGreaterThan(0);
    expect(packs.every((p) => typeof p.version === "string")).toBe(true);
  });

  it("lists generators and tables, optionally filtered by pack", async () => {
    const all = (await call("list_generators")).result.generators as readonly { id: string }[];
    expect(all.length).toBeGreaterThan(0);
    const filtered = (await call("list_generators", { pack: "lexiconlang.pirates" })).result.generators as readonly { id: string; pack: string }[];
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((g) => g.pack === "lexiconlang.pirates")).toBe(true);
    const tables = (await call("list_tables")).result.tables as readonly { id: string }[];
    expect(tables.length).toBeGreaterThan(0);
    expect(tables.some((t) => t.id === KNOWN_TABLE)).toBe(true);
    await expect(session().call("list_generators", { pack: "does.not.exist" })).rejects.toMatchObject({ code: "UNKNOWN_ID" });
  });

  it("describes generators and tables like the CLI", async () => {
    const gen = (await call("describe_generator", { id: KNOWN_GENERATOR, seed: "7" })).result;
    expect(gen).toMatchObject({ kind: "generator", id: KNOWN_GENERATOR });
    expect("outputSchema" in gen).toBe(false);
    expect(gen.example).toBeDefined();
    const table = (await call("describe_generator", { id: KNOWN_TABLE, seed: "7" })).result;
    expect(table).toMatchObject({ kind: "table", id: KNOWN_TABLE, mode: expect.any(String) });
    await expect(session().call("describe_generator", { id: "nope" })).rejects.toMatchObject({ code: "UNKNOWN_ID" });
  });

  it("generates deterministically with reproducibility metadata", async () => {
    const input = { id: KNOWN_GENERATOR, seed: "seed-1", count: 3, key: "k" };
    const a = (await call("generate", input)).result;
    const b = (await call("generate", input)).result;
    expect(a).toEqual(b);
    expect(a).toMatchObject({ seed: "seed-1", generator: KNOWN_GENERATOR, key: "k", count: 3 });
    expect((a.results as unknown[]).length).toBe(3);
    for (const [i, r] of (a.results as readonly { value: unknown; index: number; path: string }[]).entries()) {
      expect(r.index).toBe(i);
      expect(r.path).toBe(`generator:${KNOWN_GENERATOR}/key:k/item:${i}`);
    }
  });

  it("rolls tables deterministically with table paths", async () => {
    const input = { id: KNOWN_TABLE, seed: "s", count: 2, key: "roll" };
    const a = (await call("roll_table", input)).result;
    const b = (await call("roll_table", input)).result;
    expect(a).toEqual(b);
    expect(a).toMatchObject({ seed: "s", generator: KNOWN_TABLE, key: "roll", count: 2 });
    for (const [i, r] of (a.results as readonly { path: string }[]).entries()) {
      expect(r.path).toBe(`table:${KNOWN_TABLE}/key:roll/item:${i}`);
    }
  });

  it("builds a language from a base slug using child contexts", async () => {
    const input = { base: "norse", seed: "lang", words: 3, names: 2 };
    const a = (await call("build_language", input)).result;
    const b = (await call("build_language", input)).result;
    expect(a).toEqual(b);
    expect(a).toMatchObject({ base: "norse", seed: "lang" });
    expect((a.lexicon as unknown[]).length).toBe(3);
    expect((a.names as unknown[]).length).toBe(2);
    expect((a.lexicon as readonly { meaning: string; form: string }[]).every((w) => w.meaning.length > 0 && w.form.length > 0)).toBe(true);
    await expect(session().call("build_language", { base: "klingon", seed: "x" })).rejects.toMatchObject({ code: "USAGE" });
  });

  it("loads fixture packs from JSON and from a rooted path", async () => {
    const json = JSON.stringify({
      formatVersion: 1, id: "mcp.unit.fixture", version: "1.0.0", license: "CC0-1.0",
      description: "unit fixture", provenance: [], depends: [], extends: [],
      requires: [], cultures: [], meaningPacks: [], grammars: [], tables: [], corpora: [], markovModels: [], generators: [],
    });
    const s = session();
    const loaded = await s.call("load_pack", { json });
    expect(loaded).toMatchObject({ id: "mcp.unit.fixture", version: "1.0.0" });
    expect(await s.call("list_generators", { pack: "mcp.unit.fixture" })).toMatchObject({ generators: [] });

    const fromPath = await session().call("load_pack", { path: "packages/mcp/src/fixtures/mcp-test-fixture.pack.json" });
    expect(fromPath).toMatchObject({ id: "mcp.test.fixture", version: "1.0.0" });
    expect(fromPath.generators).toContain(FIXTURE_GENERATOR);
    expect(fromPath.tables).toContain(FIXTURE_TABLE);
    await expect(session().call("load_pack", { path: "../outside.pack.json" })).rejects.toMatchObject({ code: "PACK_INVALID" });
    await expect(session().call("load_pack", {})).rejects.toMatchObject({ code: "USAGE" });
    await expect(session().call("load_pack", { json, path: "x" })).rejects.toMatchObject({ code: "USAGE" });
    await expect(session().call("load_pack", { json: "not json" })).rejects.toMatchObject({ code: "PACK_INVALID" });
  });

  it("rejects a pack that cannot be installed without poisoning the session", async () => {
    const manifest = (id: string, version: string) => JSON.stringify({
      formatVersion: 1, id, version, license: "CC0-1.0",
      description: "unit fixture", provenance: [], depends: [], extends: [],
      requires: [], cultures: [], meaningPacks: [], grammars: [], tables: [], corpora: [], markovModels: [], generators: [],
    });
    const s = session();
    expect(await s.call("load_pack", { json: manifest("mcp.duplicate", "1.0.0") })).toMatchObject({ id: "mcp.duplicate", version: "1.0.0" });
    await expect(s.call("load_pack", { json: manifest("mcp.duplicate", "2.0.0") })).rejects.toMatchObject({ code: "PACK_INVALID" });
    // Session remains usable after the rejected load.
    expect(await s.call("list_packs")).toMatchObject({ packs: expect.any(Array) });
    expect(await s.call("generate", { id: KNOWN_GENERATOR, seed: "s" })).toHaveProperty("results");

    const builtin = session();
    await expect(builtin.call("load_pack", { json: manifest("lexiconlang.pirates", "9.9.9") })).rejects.toMatchObject({ code: "PACK_INVALID" });
    expect(await builtin.call("list_packs")).toMatchObject({ packs: expect.any(Array) });
    expect(await builtin.call("generate", { id: KNOWN_GENERATOR, seed: "s" })).toHaveProperty("results");
  });

  it("maps unknown tools to USAGE and rejects out-of-range counts", async () => {
    await expect(session().call("nope", {})).rejects.toBeInstanceOf(ToolError);
    await expect(session().call("generate", { id: KNOWN_GENERATOR, seed: "1", count: 0 })).rejects.toMatchObject({ code: "USAGE" });
    await expect(session().call("generate", { id: KNOWN_GENERATOR, seed: "1", count: 101 })).rejects.toMatchObject({ code: "USAGE" });
    await expect(session().call("generate", { id: "nope", seed: "1" })).rejects.toMatchObject({ code: "UNKNOWN_ID" });
  });
});

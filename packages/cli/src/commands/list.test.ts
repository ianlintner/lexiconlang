import { describe, expect, it } from "vitest";
import { listResult } from "./list.js";
import { UnknownIdError, UsageError, exitCodeFor } from "../errors.js";

describe("list CLI", () => {
  it("returns sorted packs, generators and tables with stable keys", async () => {
    const result = await listResult({ command: "list", positional: [], options: {} });
    expect(result.packs.length).toBeGreaterThanOrEqual(30);
    expect(result.generators.length).toBeGreaterThan(0);
    expect(result.tables.length).toBeGreaterThan(0);
    expect(result.packs.map((p) => p.id)).toEqual([...result.packs.map((p) => p.id)].sort());
    expect(result.generators.map((g) => g.id)).toEqual([...result.generators.map((g) => g.id)].sort());
    expect(result.tables.map((t) => t.id)).toEqual([...result.tables.map((t) => t.id)].sort());
    expect(Object.keys(result)).toEqual(["packs", "generators", "tables"]);
    expect(Object.keys(result.packs[0]!)).toEqual(["id", "version", "generators", "tables"]);
    const json = JSON.stringify(result);
    expect(JSON.parse(json)).toEqual(result);
  });

  it("filters all three arrays by --pack", async () => {
    const result = await listResult({ command: "list", positional: [], options: { pack: "lexiconlang.pirates" } });
    expect(result.packs.map((p) => p.id)).toEqual(["lexiconlang.pirates"]);
    expect(result.generators.length).toBeGreaterThan(0);
    expect(new Set(result.generators.map((g) => g.pack))).toEqual(new Set(["lexiconlang.pirates"]));
    expect(new Set(result.tables.map((t) => t.pack))).toEqual(new Set(["lexiconlang.pirates"]));
  });

  it("rejects an unknown --pack id with exit code 3", async () => {
    await expect(listResult({ command: "list", positional: [], options: { pack: "no.such.pack" } }))
      .rejects.toBeInstanceOf(UnknownIdError);
    expect(exitCodeFor(new UnknownIdError("pack", "no.such.pack"))).toBe(3);
  });

  it("rejects a missing --pack value with exit code 2", async () => {
    await expect(listResult({ command: "list", positional: [], options: { pack: true } }))
      .rejects.toBeInstanceOf(UsageError);
    expect(exitCodeFor(new UsageError("bad"))).toBe(2);
  });

  it("loads a third-party pack from --pack-file", async () => {
    const file = new URL("../fixtures/cli-test-fixture.pack.json", import.meta.url).pathname;
    const result = await listResult({ command: "list", positional: [], options: { "pack-file": file, pack: "cli.test.fixture" } });
    expect(result.packs).toEqual([{ id: "cli.test.fixture", version: "1.0.0", generators: 1, tables: 1 }]);
    expect(result.generators.map((g) => g.id)).toEqual(["cli.test.fixture/generator/harbor-sign"]);
    expect(result.tables.map((t) => t.id)).toEqual(["cli.test.fixture/table/harbor"]);
  });

  it("maps PackValidationError to exit code 4", async () => {
    const { PackValidationError } = await import("@lexiconlang/packs");
    const { PackError } = await import("../errors.js");
    const error = new PackValidationError([{ code: "SCHEMA", pointer: "", message: "bad" }]);
    expect(exitCodeFor(error)).toBe(4);
    expect(exitCodeFor(new PackError(error.message))).toBe(4);
  });
});

import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { describeResult } from "./describe.js";
import { PackError, UnknownIdError, UsageError, exitCodeFor } from "../errors.js";

describe("describe CLI", () => {
  it("describes a generator with a key-ordered JSON document and deterministic example", async () => {
    const args = { command: "describe", positional: ["lexiconlang.pirates/generator/ship-name"], options: {} };
    const first = await describeResult(args);
    const second = await describeResult(args);
    expect(first).toEqual(second);
    expect(first.kind).toBe("generator");
    expect(first.id).toBe("lexiconlang.pirates/generator/ship-name");
    expect(first.pack).toBe("lexiconlang.pirates");
    expect(first.input).toBe("none");
    expect(first.output).toBe("string");
    expect(first.example).not.toBeNull();
    expect("outputSchema" in first).toBe(false);
    expect(Object.keys(first)).toEqual([
      "kind", "id", "pack", "version", "engine", "profile", "tags", "input",
      "output", "portable", "description", "example",
    ]);
  });

  it("describes a table with a rolled example", async () => {
    const result = await describeResult({ command: "describe", positional: ["lexiconlang.pirates/table/sea-encounter"], options: {} });
    expect(result.kind).toBe("table");
    expect(result.id).toBe("lexiconlang.pirates/table/sea-encounter");
    expect(result.mode).toBe("weighted");
    expect((result.example as { text: string }).text).toBeTruthy();
    expect(Object.keys(result)).toEqual(["kind", "id", "pack", "mode", "entries", "example"]);
  });

  it("honours --seed", async () => {
    const a = await describeResult({ command: "describe", positional: ["lexiconlang.pirates/generator/ship-name"], options: { seed: "alpha" } });
    const b = await describeResult({ command: "describe", positional: ["lexiconlang.pirates/generator/ship-name"], options: { seed: "beta" } });
    expect(JSON.stringify(a.example)).not.toBe(JSON.stringify(b.example));
  });

  it("resolves ids from a third-party pack", async () => {
    const file = new URL("../fixtures/cli-test-fixture.pack.json", import.meta.url).pathname;
    const result = await describeResult({ command: "describe", positional: ["cli.test.fixture/generator/harbor-sign"], options: { "pack-file": file } });
    expect(result.kind).toBe("generator");
    expect(result.pack).toBe("cli.test.fixture");
    expect(typeof result.example).toBe("string");
  });

  it("rejects an unknown id with exit code 3", async () => {
    await expect(describeResult({ command: "describe", positional: ["no.such/id"], options: {} }))
      .rejects.toBeInstanceOf(UnknownIdError);
    expect(exitCodeFor(new UnknownIdError("generator or table", "no.such/id"))).toBe(3);
  });

  it("rejects a missing id with exit code 2", async () => {
    await expect(describeResult({ command: "describe", positional: [], options: {} }))
      .rejects.toBeInstanceOf(UsageError);
    expect(exitCodeFor(new UsageError("missing id"))).toBe(2);
  });

  it("maps a failed --pack-file load to exit code 4", async () => {
    const dir = await mkdtemp(join(tmpdir(), "lexcli-bad-"));
    const file = join(dir, "bad.pack.json");
    await writeFile(file, JSON.stringify({ formatVersion: 1, id: "bad" }));
    await expect(describeResult({ command: "describe", positional: ["lexiconlang.pirates/generator/ship-name"], options: { "pack-file": file } }))
      .rejects.toBeInstanceOf(PackError);
    expect(exitCodeFor(new PackError("pack validation failed"))).toBe(4);
  });
});

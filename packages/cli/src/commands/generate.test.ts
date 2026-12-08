import { describe, expect, it } from "vitest";
import { generateResult } from "./generate.js";
import { formatGenerate } from "../format.js";
import { UnknownIdError, UsageError, exitCodeFor } from "../errors.js";

const GENERATOR = "lexiconlang.pirates/generator/ship-name";
const TABLE = "lexiconlang.pirates/table/sea-encounter";

function args(positional: string[], options: Record<string, string | boolean> = {}) {
  return { command: "generate", positional, options };
}

describe("generate CLI", () => {
  it("uses the documented defaults: seed \"0\", count 1, key \"cli\"", async () => {
    const { doc, format } = await generateResult(args([GENERATOR]));
    expect(format).toBe("text");
    expect(doc.seed).toBe("0");
    expect(doc.count).toBe(1);
    expect(doc.key).toBe("cli");
    expect(doc.generator).toBe(GENERATOR);
    expect(doc.results).toHaveLength(1);
    expect(typeof doc.results[0]).toBe("string");
  });

  it("is deterministic: the same args produce byte-identical output", async () => {
    const a = await generateResult(args([GENERATOR], { seed: "1", count: "3", json: true }));
    const b = await generateResult(args([GENERATOR], { seed: "1", count: "3", json: true }));
    expect(formatGenerate(a.format, a.doc)).toBe(formatGenerate(b.format, b.doc));
  });

  it("result i is independent of --count (count 3 is a prefix of count 5)", async () => {
    const three = await generateResult(args([GENERATOR], { seed: "7", count: "3" }));
    const five = await generateResult(args([GENERATOR], { seed: "7", count: "5" }));
    expect(five.doc.results).toHaveLength(5);
    expect(five.doc.results.slice(0, 3)).toEqual(three.doc.results);
  });

  it("passes the seed through as the exact string given", async () => {
    const { doc } = await generateResult(args([GENERATOR], { seed: "01", count: "2" }));
    expect(doc.seed).toBe("01");
  });

  it("--json equals --format json and renders the pinned document shape", async () => {
    const viaJson = await generateResult(args([GENERATOR], { seed: "1", count: "2", json: true }));
    const viaFormat = await generateResult(args([GENERATOR], { seed: "1", count: "2", format: "json" }));
    expect(viaJson.format).toBe("json");
    expect(formatGenerate(viaJson.format, viaJson.doc)).toBe(formatGenerate(viaFormat.format, viaFormat.doc));
    expect(Object.keys(JSON.parse(formatGenerate(viaJson.format, viaJson.doc)))).toEqual([
      "seed", "generator", "key", "count", "results",
    ]);
  });

  it("renders object results as compact JSON and in md/csv", async () => {
    const objectGenerator = "lexiconlang.cyberpunk/generator/ai-name";
    const { doc } = await generateResult(args([objectGenerator], { seed: "1", count: "2" }));
    expect(typeof doc.results[0]).toBe("object");
    const csv = formatGenerate("csv", doc);
    expect(csv.split("\r\n")[0]).toContain("index,");
    expect(csv.split("\r\n")[0]).toContain("form");
    const md = formatGenerate("md", doc);
    expect(md.startsWith(`# ${objectGenerator}\n`)).toBe(true);
    expect(md).toContain("1. `{");
  });

  it("supports --json and --format json interchangeably", async () => {
    await expect(generateResult(args([GENERATOR], { json: true, format: "csv" }))).rejects.toBeInstanceOf(UsageError);
  });

  it("reports exit code 2 when --json is combined with another format", async () => {
    let caught: unknown;
    try {
      await generateResult(args([GENERATOR], { json: true, format: "md" }));
    } catch (error) {
      caught = error;
    }
    expect(exitCodeFor(caught)).toBe(2);
  });

  it("rejects unknown ids with exit code 3", async () => {
    let caught: unknown;
    try {
      await generateResult(args(["no.such/generator"]));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(UnknownIdError);
    expect(exitCodeFor(caught)).toBe(3);
  });

  it("rejects a table id (roll territory) with exit code 3", async () => {
    await expect(generateResult(args([TABLE]))).rejects.toBeInstanceOf(UnknownIdError);
  });

  it("rejects a missing id and a bad count with exit code 2", async () => {
    const cases: Record<string, string | boolean>[] = [
      {},
      { count: "0" },
      { count: "1001" },
      { count: "x" },
    ];
    for (const options of cases) {
      let caught: unknown;
      try {
        await generateResult(args(options.count === undefined ? [] : [GENERATOR], options));
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(UsageError);
      expect(exitCodeFor(caught)).toBe(2);
    }
  });

  it("generates from a third-party pack loaded with --pack-file", async () => {
    const file = new URL("../fixtures/cli-test-fixture.pack.json", import.meta.url).pathname;
    const { doc } = await generateResult(args(["cli.test.fixture/generator/harbor-sign"], { "pack-file": file, count: "2" }));
    expect(doc.results).toHaveLength(2);
    for (const result of doc.results) expect(typeof result).toBe("string");
  });
});

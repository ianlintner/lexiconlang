import { describe, expect, it } from "vitest";
import { rollResult } from "./roll.js";
import { formatRoll } from "../format.js";
import { UnknownIdError, UsageError, exitCodeFor } from "../errors.js";

const TABLE = "lexiconlang.pirates/table/sea-encounter";
const DICE_TABLE = "lexiconlang.pirates/table/weather-portent";

function args(positional: string[], options: Record<string, string | boolean> = {}) {
  return { command: "roll", positional, options };
}

function rendered(result: Awaited<ReturnType<typeof rollResult>>): string {
  if (result.format === "foundry") return result.text;
  return formatRoll(result.format, result.doc);
}

describe("roll CLI", () => {
  it("uses the documented defaults: seed \"0\", count 1, key \"cli\"", async () => {
    const result = await rollResult(args([TABLE]));
    expect(result.format).toBe("text");
    if (result.format === "foundry") throw new Error("unreachable");
    expect(result.doc.seed).toBe("0");
    expect(result.doc.count).toBe(1);
    expect(result.doc.key).toBe("cli");
    expect(result.doc.table).toBe(TABLE);
    expect(result.doc.results).toHaveLength(1);
    expect(result.doc.results[0]?.text).toBeTruthy();
  });

  it("is deterministic and prefix-stable across --count", async () => {
    const a = rendered(await rollResult(args([TABLE], { seed: "1", count: "3", json: true })));
    const b = rendered(await rollResult(args([TABLE], { seed: "1", count: "3", json: true })));
    expect(a).toBe(b);
    const two = await rollResult(args([TABLE], { seed: "1", count: "2" }));
    const five = await rollResult(args([TABLE], { seed: "1", count: "5" }));
    if (two.format === "foundry" || five.format === "foundry") throw new Error("unreachable");
    expect(five.doc.results.slice(0, 2)).toEqual(two.doc.results);
  });

  it("json renders {seed, table, key, count, results}", async () => {
    const result = await rollResult(args([TABLE], { seed: "1", count: "2", format: "json" }));
    const parsed = JSON.parse(rendered(result));
    expect(Object.keys(parsed)).toEqual(["seed", "table", "key", "count", "results"]);
    expect(parsed.results).toHaveLength(2);
    expect(parsed.results[0].text).toBeTruthy();
  });

  it("text prints one text per line", async () => {
    const result = await rollResult(args([TABLE], { seed: "1", count: "2" }));
    expect(rendered(result).split("\n").filter(Boolean)).toHaveLength(2);
  });

  it("exports a weighted table as a Foundry RollTable", async () => {
    const result = await rollResult(args([TABLE], { format: "foundry" }));
    expect(result.format).toBe("foundry");
    const doc = JSON.parse(rendered(result));
    expect(doc.name).toBe(TABLE);
    expect(doc.description).toMatch(/^Exported from lexiconlang lexiconlang\.pirates@/);
    expect(doc.formula).toMatch(/^1d\d+$/);
    expect(doc.replacement).toBe(true);
    expect(doc.displayRoll).toBe(true);
    expect(doc.results.length).toBeGreaterThan(0);
    for (const entry of doc.results) expect(entry.range).toHaveLength(2);
    expect(doc.results[0]).toEqual({
      type: "text",
      text: "A laden merchant vessel flying unfamiliar colors.",
      weight: 4,
      range: [1, 4],
      drawn: false,
    });
  });

  it("exports a dice table with its ranges and <count>d<sides> formula", async () => {
    const result = await rollResult(args([DICE_TABLE], { format: "foundry" }));
    const doc = JSON.parse(rendered(result));
    expect(doc.formula).toBe("1d6");
    expect(doc.results.map((r: { range: number[] }) => r.range)).toEqual([[1, 2], [3, 3], [4, 4], [5, 5], [6, 6]]);
  });

  it("ignores seed/count for foundry output (still validating them)", async () => {
    const plain = rendered(await rollResult(args([TABLE], { format: "foundry" })));
    const seeded = rendered(await rollResult(args([TABLE], { format: "foundry", seed: "9", count: "4", key: "x" })));
    expect(seeded).toBe(plain);
    await expect(rollResult(args([TABLE], { format: "foundry", count: "0" }))).rejects.toBeInstanceOf(UsageError);
  });

  it("rejects csv / --json+foundry with exit code 2", async () => {
    const cases: Record<string, string | boolean>[] = [{ format: "csv" }, { format: "foundry", json: true }];
    for (const options of cases) {
      let caught: unknown;
      try {
        await rollResult(args([TABLE], options));
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(UsageError);
      expect(exitCodeFor(caught)).toBe(2);
    }
  });

  it("rejects unknown ids with exit code 3", async () => {
    let caught: unknown;
    try {
      await rollResult(args(["no.such/table"]));
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(UnknownIdError);
    expect(exitCodeFor(caught)).toBe(3);
    // GENERATOR ids are not tables.
    await expect(rollResult(args(["lexiconlang.pirates/generator/ship-name"]))).rejects.toBeInstanceOf(UnknownIdError);
  });

  it("rejects a missing id with exit code 2", async () => {
    await expect(rollResult(args([]))).rejects.toBeInstanceOf(UsageError);
  });

  it("exports a table from a third-party pack via --pack-file", async () => {
    const file = new URL("../fixtures/cli-test-fixture.pack.json", import.meta.url).pathname;
    const result = await rollResult(args(["cli.test.fixture/table/harbor"], { "pack-file": file, format: "foundry" }));
    const doc = JSON.parse(rendered(result));
    expect(doc.name).toBe("cli.test.fixture/table/harbor");
    expect(doc.description).toBe("Exported from lexiconlang cli.test.fixture@1.0.0");
    expect(doc.formula).toBe("1d1");
    expect(doc.results).toEqual([{ type: "text", text: "Calm water.", weight: 1, range: [1, 1], drawn: false }]);
  });
});

import { describe, expect, it } from "vitest";
import type { TableData } from "@lexiconlang/packs";
import { UsageError, exitCodeFor } from "./errors.js";
import {
  compactJson,
  countOption,
  csvField,
  formatFoundry,
  formatGenerate,
  formatRoll,
  foundryTable,
  resolveFormat,
  textLines,
  type GenerateDocument,
  type RollDocument,
} from "./format.js";

const pack = { id: "lexiconlang.pirates", version: "0.1.0" };

const weighted: TableData = {
  id: "demo/table/weighted",
  mode: "weighted",
  entries: [
    { key: "a", weight: 4, result: { type: "text", text: "Alpha, with a comma." } },
    { key: "b", weight: 3, result: { type: "text", text: 'Beta "quoted"' } },
    { key: "c", result: { type: "text", text: "Gamma, default weight" } },
    { key: "d", weight: 2, result: { type: "generator", generator: "demo/generator/x" } },
  ],
};

const dice: TableData = {
  id: "demo/table/dice",
  mode: "dice",
  dice: { count: 2, sides: 6, modifier: 0 },
  entries: [
    { key: "low", range: [2, 5], result: { type: "text", text: "Low" } },
    { key: "mid", range: [6, 8], result: { type: "text", text: "Mid" } },
    { key: "high", range: [9, 12], result: { type: "text", text: "High" } },
  ],
};

const diceModifier: TableData = {
  id: "demo/table/dice-mod",
  mode: "dice",
  dice: { count: 1, sides: 4, modifier: -1 },
  entries: [{ key: "r0", range: [0, 0], result: { type: "text", text: "Zero" } }, { key: "r1", range: [1, 3], result: { type: "text", text: "One to three" } }],
};

function doc(results: GenerateDocument["results"], count = results.length): GenerateDocument {
  return { seed: "1", generator: "demo/generator/x", key: "cli", count, results };
}

describe("resolveFormat", () => {
  it("defaults to text and maps --json to json", () => {
    expect(resolveFormat({ options: {} }, ["json", "md"], "generate")).toBe("text");
    expect(resolveFormat({ options: { json: true } }, ["json", "md"], "generate")).toBe("json");
    expect(resolveFormat({ options: { format: "md" } }, ["json", "md"], "generate")).toBe("md");
    expect(resolveFormat({ options: { json: true, format: "json" } }, ["json"], "generate")).toBe("json");
  });

  it("rejects bad flag combinations with exit code 2", () => {
    const cases: Record<string, string | boolean>[] = [{ json: true, format: "md" }, { format: "foundry" }, { format: true }, { json: "yes" }];
    for (const options of cases) {
      let caught: unknown;
      try {
        resolveFormat({ options }, ["json", "md", "csv"], "generate");
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(UsageError);
      expect(exitCodeFor(caught)).toBe(2);
    }
  });
});

describe("countOption", () => {
  it("defaults to 1 and accepts 1..1000", () => {
    expect(countOption({ options: {} })).toBe(1);
    expect(countOption({ options: { count: "1" } })).toBe(1);
    expect(countOption({ options: { count: "1000" } })).toBe(1000);
  });

  it("rejects anything outside the integer range with exit code 2", () => {
    for (const count of ["0", "1001", "-1", "1.5", "abc", "", "1e3", true]) {
      let caught: unknown;
      try {
        countOption({ options: { count } });
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(UsageError);
      expect(exitCodeFor(caught)).toBe(2);
    }
  });
});

describe("generate formats", () => {
  it("text prints one result per line, strings as-is and objects as compact JSON", () => {
    expect(textLines(["Sea Wraith", { form: "A", n: 1 }])).toBe('Sea Wraith\n{"form":"A","n":1}\n');
  });

  it("json is one newline-terminated document with a stable key order", () => {
    const text = formatGenerate("json", doc(["A"], 1));
    expect(text).toBe('{"seed":"1","generator":"demo/generator/x","key":"cli","count":1,"results":["A"]}\n');
    expect(JSON.parse(text)).toEqual(doc(["A"], 1));
  });

  it("md renders a heading and a numbered list, JSON in backticks", () => {
    expect(formatGenerate("md", doc(["Sea Wraith", { form: "A" }]))).toBe(
      "# demo/generator/x\n\n1. Sea Wraith\n2. `{\"form\":\"A\"}`\n",
    );
  });

  it("csv uses index,value for string results", () => {
    expect(formatGenerate("csv", doc(["Sea Wraith", "B"]))).toBe("index,value\r\n1,Sea Wraith\r\n2,B\r\n");
  });

  it("csv uses a sorted union of object keys, JSON-encoding nested values", () => {
    const text = formatGenerate("csv", doc([
      { translation: "a, b", form: "A", parts: [{ form: "A" }] },
      { form: "B", language: "x" },
    ]));
    expect(text).toBe(
      'index,form,language,parts,translation\r\n1,A,,"[{""form"":""A""}]","a, b"\r\n2,B,x,,\r\n',
    );
    const lines = text.split("\r\n");
    expect(lines[0]).toBe("index,form,language,parts,translation");
    expect(lines[1]).toBe('1,A,,"[{""form"":""A""}]","a, b"');
    expect(lines[2]).toBe("2,B,x,,");
  });

  it("csv quotes per RFC 4180", () => {
    expect(csvField("plain")).toBe("plain");
    expect(csvField("a,b")).toBe('"a,b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField("two\nlines")).toBe('"two\nlines"');
  });
});

describe("roll formats", () => {
  const rollDoc: RollDocument = {
    seed: "1",
    table: "demo/table/weighted",
    key: "cli",
    count: 1,
    results: [{ table: "demo/table/weighted", entry: "a", text: "Alpha, with a comma.", children: [] }],
  };

  it("text prints one text per line", () => {
    expect(formatRoll("text", rollDoc)).toBe("Alpha, with a comma.\n");
  });

  it("json keeps the document shape", () => {
    expect(JSON.parse(formatRoll("json", rollDoc))).toEqual(rollDoc);
  });

  it("md escapes markdown-significant characters", () => {
    const row = { table: "demo/table/weighted", entry: "a", text: "use *this* [now]", children: [] };
    expect(formatRoll("md", { ...rollDoc, results: [row] })).toBe(
      "# demo/table/weighted\n\n1. use \\*this\\* \\[now\\]\n",
    );
  });
});

describe("foundry export", () => {
  it("maps a weighted table to cumulative ranges and a 1d<total> formula", () => {
    expect(foundryTable(weighted, pack)).toEqual({
      name: "demo/table/weighted",
      description: "Exported from lexiconlang lexiconlang.pirates@0.1.0",
      formula: "1d10",
      replacement: true,
      displayRoll: true,
      results: [
        { type: "text", text: "Alpha, with a comma.", weight: 4, range: [1, 4], drawn: false },
        { type: "text", text: 'Beta "quoted"', weight: 3, range: [5, 7], drawn: false },
        // default weight 1
        { type: "text", text: "Gamma, default weight", weight: 1, range: [8, 8], drawn: false },
        // non-text result exports the entry key (documented limitation)
        { type: "text", text: "d", weight: 2, range: [9, 10], drawn: false },
      ],
    });
  });

  it("maps a dice table to its ranges and a <count>d<sides> formula", () => {
    expect(foundryTable(dice, pack)).toEqual({
      name: "demo/table/dice",
      description: "Exported from lexiconlang lexiconlang.pirates@0.1.0",
      formula: "2d6",
      replacement: true,
      displayRoll: true,
      results: [
        { type: "text", text: "Low", weight: 1, range: [2, 5], drawn: false },
        { type: "text", text: "Mid", weight: 1, range: [6, 8], drawn: false },
        { type: "text", text: "High", weight: 1, range: [9, 12], drawn: false },
      ],
    });
  });

  it("appends a signed modifier to the dice formula", () => {
    expect(foundryTable(diceModifier, pack).formula).toBe("1d4-1");
  });

  it("prints one newline-terminated compact document", () => {
    const text = formatFoundry(weighted, pack);
    expect(text.endsWith("\n")).toBe(true);
    expect(text).toBe(compactJson(foundryTable(weighted, pack)) + "\n");
  });
});

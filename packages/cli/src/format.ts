// Pure output formatters for `generate` and `roll`.
//
// Every renderer returns the exact text written to stdout (newline-terminated)
// so it can be unit-tested without touching the process streams. The output is
// a pure function of its arguments: identical arguments must produce
// byte-identical text (see the determinism tests).

import type { Json, TableData, TableResult } from "@lexiconlang/packs";
import { UsageError } from "./errors.js";

/** Output formats accepted by `generate`. */
export type GenerateFormat = "text" | "json" | "md" | "csv";
/** Output formats accepted by `roll`. */
export type RollFormat = "text" | "json" | "md" | "foundry";

/** A rolled table row as printed by `roll` (a structural subset of `TableRoll`). */
export interface RollRow {
  table: string;
  entry: string;
  total?: number;
  dice?: readonly number[];
  text: string;
  children: readonly RollRow[];
}

/** Compact JSON with a stable key order (insertion order of the input). */
export function compactJson(value: unknown): string {
  return JSON.stringify(value);
}

/**
 * Resolve `--format <f>` / `--json` into one format. `--json` is exactly
 * `--format json`; passing both is fine when they agree, and anything outside
 * `allowed` is a usage error (exit 2).
 */
export function resolveFormat(
  args: { options: Record<string, string | boolean> },
  allowed: readonly string[],
  what: string,
): string {
  const json = args.options["json"];
  if (json !== undefined && json !== true) throw new UsageError("--json takes no value");
  const format = args.options["format"];
  if (format !== undefined && typeof format !== "string") throw new UsageError("--format requires a value");
  if (json === true) {
    if (format !== undefined && format !== "json") {
      throw new UsageError(`--json conflicts with --format ${format}`);
    }
    return "json";
  }
  if (format === undefined) return "text";
  if (!allowed.includes(format)) {
    throw new UsageError(`unknown ${what} format: ${format} (expected ${allowed.join(", ")})`);
  }
  return format;
}

/** Validate `--count`: an integer in 1..1000 (default 1). */
export function countOption(args: { options: Record<string, string | boolean> }): number {
  const raw = args.options["count"];
  if (raw === undefined) return 1;
  if (typeof raw !== "string" || !/^[0-9]+$/.test(raw)) {
    throw new UsageError("--count must be an integer between 1 and 1000");
  }
  const count = Number(raw);
  if (!Number.isSafeInteger(count) || count < 1 || count > 1000) {
    throw new UsageError("--count must be an integer between 1 and 1000");
  }
  return count;
}

// ---------------------------------------------------------------------------
// generate
// ---------------------------------------------------------------------------

export interface GenerateDocument {
  seed: string;
  generator: string;
  key: string;
  count: number;
  results: Json[];
}

/** Text mode: one result per line (strings as-is, everything else compact JSON). */
export function textLines(results: readonly Json[]): string {
  return results.map((r) => (typeof r === "string" ? r : compactJson(r))).join("\n") + "\n";
}

/** CSV field per RFC 4180: quote when the field contains `,`, `"`, CR or LF. */
export function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function csvRow(fields: readonly string[]): string {
  return fields.map(csvField).join(",") + "\r\n";
}

export function formatGenerate(format: GenerateFormat, doc: GenerateDocument): string {
  switch (format) {
    case "json":
      return compactJson(doc) + "\n";
    case "text":
      return textLines(doc.results);
    case "md": {
      const lines = [`# ${doc.generator}`, ""];
      doc.results.forEach((r, i) => {
        lines.push(`${i + 1}. ${typeof r === "string" ? r : `\`${compactJson(r)}\``}`);
      });
      return lines.join("\n") + "\n";
    }
    case "csv":
      return formatGenerateCsv(doc.results);
  }
}

function formatGenerateCsv(results: readonly Json[]): string {
  const objects = results.every((r) => r !== null && typeof r === "object" && !Array.isArray(r));
  if (objects) {
    const keys = new Set<string>();
    for (const r of results) for (const k of Object.keys(r as Record<string, Json>)) keys.add(k);
    const columns = [...keys].sort();
    const rows = [csvRow(["index", ...columns])];
    results.forEach((r, i) => {
      const record = r as Record<string, Json>;
      rows.push(csvRow([String(i + 1), ...columns.map((k) => (k in record ? csvScalar(record[k] as Json) : ""))]));
    });
    return rows.join("");
  }
  const rows = [csvRow(["index", "value"])];
  results.forEach((r, i) => rows.push(csvRow([String(i + 1), csvScalar(r)])));
  return rows.join("");
}

/** Strings as-is, scalars via String(), nested values JSON-encoded. */
function csvScalar(value: Json): string {
  if (typeof value === "string") return value;
  if (value !== null && typeof value === "object") return compactJson(value);
  return String(value);
}

// ---------------------------------------------------------------------------
// roll
// ---------------------------------------------------------------------------

export interface RollDocument {
  seed: string;
  table: string;
  key: string;
  count: number;
  results: RollRow[];
}

export function formatRoll(format: Exclude<RollFormat, "foundry">, doc: RollDocument): string {
  switch (format) {
    case "json":
      return compactJson(doc) + "\n";
    case "text":
      return textLines(doc.results.map((r) => r.text));
    case "md": {
      const lines = [`# ${doc.table}`, ""];
      doc.results.forEach((r, i) => lines.push(`${i + 1}. ${mdInline(r.text)}`));
      return lines.join("\n") + "\n";
    }
  }
}

/** Escape the characters that would break a Markdown list item. */
function mdInline(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/([`*_[\]<>])/g, "\\$1").replace(/\r?\n/g, " ");
}

/** One `results[]` entry of a Foundry VTT v12 RollTable document. */
export interface FoundryResult {
  type: "text";
  text: string;
  weight: number;
  range: [number, number];
  drawn: false;
}

/** Foundry VTT v12 RollTable document. */
export interface FoundryTable {
  name: string;
  description: string;
  formula: string;
  replacement: true;
  displayRoll: true;
  results: FoundryResult[];
}

/** The literal text of a `type:"text"` result, otherwise the entry key (documented limitation). */
function foundryText(entry: TableData["entries"][number]): string {
  const result: TableResult = entry.result;
  return result.type === "text" ? result.text : entry.key;
}

/**
 * Map a table onto a Foundry RollTable.
 *
 * - weighted: entry weights as given (default 1), cumulative ranges from 1,
 *   formula `1d<total weight>`.
 * - dice: the entry ranges as given, formula `<count>d<sides>` plus the
 *   signed modifier when it is non-zero.
 */
export function foundryTable(table: TableData, pack: { id: string; version: string }): FoundryTable {
  const results: FoundryResult[] = [];
  let formula: string;
  if (table.mode === "dice") {
    const dice = table.dice ?? { count: 1, sides: 6, modifier: 0 };
    const modifier = dice.modifier === 0 ? "" : dice.modifier > 0 ? `+${dice.modifier}` : String(dice.modifier);
    formula = `${dice.count}d${dice.sides}${modifier}`;
    for (const entry of table.entries) {
      const range = entry.range ?? [1, 1];
      results.push({ type: "text", text: foundryText(entry), weight: entry.weight ?? 1, range: [range[0], range[1]], drawn: false });
    }
  } else {
    let cumulative = 0;
    for (const entry of table.entries) {
      const weight = entry.weight ?? 1;
      const lo = cumulative + 1;
      cumulative += weight;
      results.push({ type: "text", text: foundryText(entry), weight, range: [lo, cumulative], drawn: false });
    }
    formula = `1d${cumulative}`;
  }
  return {
    name: table.id,
    description: `Exported from lexiconlang ${pack.id}@${pack.version}`,
    formula,
    replacement: true,
    displayRoll: true,
    results,
  };
}

export function formatFoundry(table: TableData, pack: { id: string; version: string }): string {
  return compactJson(foundryTable(table, pack)) + "\n";
}

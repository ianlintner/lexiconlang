/**
 * Playground parity: the browser core must produce exactly the same results as
 * a directly-created builtin World with identical seed/key/index inputs.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createBuiltinWorld } from "../packages/catalog/src/index";
import {
  DEFAULT_COUNT,
  DEFAULT_KEY,
  DEFAULT_SEED,
  cliCommand,
  formatItem,
  groupOptions,
  isTableId,
  isTableValue,
  listOptions,
  normalizeCount,
  parseQuery,
  runPlayground,
  serializeQuery,
} from "../docs-site/.vitepress/theme/playground-core";

const GENERATOR = "lexiconlang.pirates/generator/ship-name";
const TABLE = "lexiconlang.pirates/table/sea-encounter";

describe("playground-core generation parity", () => {
  it("matches a direct createBuiltinWorld generator run", () => {
    const world = createBuiltinWorld({ seed: "1" });
    const request = { id: GENERATOR, seed: "1", count: 3, key: "playground" };
    const expected = [0, 1, 2].map((i) => world.generateItem(GENERATOR, "playground", i));
    const result = runPlayground(world, request);
    expect(result.lines).toEqual(expected.map(formatItem));
    expect(result.command).toBe("lexiconlang generate 'lexiconlang.pirates/generator/ship-name' --seed '1' --count 3 --key 'playground'");
  });

  it("covers the table roll path", () => {
    const world = createBuiltinWorld({ seed: "1" });
    const request = { id: TABLE, seed: "1", count: 3, key: "playground" };
    const expected = [0, 1, 2].map((i) => world.roll(TABLE, "playground", i));
    expect(runPlayground(world, request).lines).toEqual(expected.map(formatItem));
    expect(cliCommand(request)).toContain("lexiconlang roll");
  });

  it("lists and groups generator/table options into one optgroup level", () => {
    const world = createBuiltinWorld({ seed: "1" });
    const options = listOptions(world);
    expect(options.some((o) => o.kind === "generator" && o.id === GENERATOR)).toBe(true);
    expect(options.some((o) => o.kind === "table" && o.id === TABLE)).toBe(true);
    const grouped = groupOptions(options);
    expect(grouped.some((g) => g.pack === "lexiconlang.pirates" && g.kind === "generator")).toBe(true);
    expect(grouped.some((g) => g.pack === "lexiconlang.pirates" && g.kind === "table")).toBe(true);
    // Flat labels: pack + kind share a single optgroup level, never nested.
    expect(grouped[0]?.label).toBe(`${grouped[0]?.pack} — Generators`);
    expect(grouped.every((g) => g.label === `${g.pack} — ${g.kind === "generator" ? "Generators" : "Tables"}`)).toBe(true);
  });

  it("derives kind from the selected option's value, not the id string", () => {
    const world = createBuiltinWorld({ seed: "1" });
    expect(isTableValue(`generator:${GENERATOR}`)).toBe(false);
    expect(isTableValue(`table:${TABLE}`)).toBe(true);
    expect(isTableId(world, TABLE)).toBe(true);
    expect(isTableId(world, GENERATOR)).toBe(false);
    const request = { id: GENERATOR, seed: "1", count: 1, key: "playground" };
    expect(cliCommand(request, "table")).toContain("lexiconlang roll");
    expect(cliCommand(request, "generator")).toContain("lexiconlang generate");
  });

  it("renders a flat select: no nested optgroups or child elements in options", () => {
    const file = fileURLToPath(new URL("../docs-site/.vitepress/theme/components/Playground.vue", import.meta.url));
    const markup = readFileSync(file, "utf8");
    const select = markup.slice(markup.indexOf("<select"), markup.indexOf("</select>"));
    // Each line-level tag opens/closes on the same line in this SFC; a nested
    // optgroup would require an optgroup inside the option loop body.
    expect(select).toContain("<optgroup");
    expect(select).not.toMatch(/<optgroup[^>]*>[\s\S]*?<optgroup/);
    expect(select).not.toMatch(/<option[^>]*>\s*<(small|span|em|b|div)\b/i);
  });

  it("rebuilds the world on Generate, not on every seed keystroke", () => {
    const file = fileURLToPath(new URL("../docs-site/.vitepress/theme/components/Playground.vue", import.meta.url));
    const script = readFileSync(file, "utf8").split("</script>")[0] ?? "";
    expect(script).not.toMatch(/\bwatch\s*\(/);
    expect(script).toContain("ensureWorld()");
  });
});

describe("playground-core query params", () => {
  it("round-trips a full request", () => {
    const request = { id: GENERATOR, seed: "salty-7", count: 9, key: "custom" };
    expect(parseQuery(`?${serializeQuery(request)}`)).toEqual(request);
  });

  it("applies defaults and clamps count", () => {
    expect(parseQuery("")).toEqual({ id: "", seed: DEFAULT_SEED, count: DEFAULT_COUNT, key: DEFAULT_KEY });
    expect(normalizeCount("999")).toBe(50);
    expect(normalizeCount("-4")).toBe(1);
    expect(normalizeCount("not-a-number")).toBe(DEFAULT_COUNT);
  });
});

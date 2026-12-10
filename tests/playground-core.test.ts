/**
 * Playground parity: the browser core must produce exactly the same results as
 * a directly-created builtin World with identical seed/key/index inputs.
 */
import { describe, expect, it } from "vitest";
import { createBuiltinWorld } from "../packages/catalog/src/index";
import {
  DEFAULT_COUNT,
  DEFAULT_KEY,
  DEFAULT_SEED,
  cliCommand,
  formatItem,
  groupOptions,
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

  it("lists and groups generator/table options", () => {
    const world = createBuiltinWorld({ seed: "1" });
    const options = listOptions(world);
    expect(options.some((o) => o.kind === "generator" && o.id === GENERATOR)).toBe(true);
    expect(options.some((o) => o.kind === "table" && o.id === TABLE)).toBe(true);
    const grouped = groupOptions(options);
    expect(grouped.some((g) => g.pack === "lexiconlang.pirates" && g.groups.length === 2)).toBe(true);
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

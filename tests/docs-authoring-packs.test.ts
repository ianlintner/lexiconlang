// Regression guard for the fenced pack manifests in the authoring guide.
//
// The guide is executable documentation: every `<!-- pack-example: NAME -->`
// marker must be followed by a ```json block that is a valid F2 pack. The
// test parses the Markdown directly so a stale or malformed example fails CI
// instead of misleading an author. The base example declares a dependency on
// the shipped norse base pack, so loadPack gets a resolver backed by that
// manifest (the same data the catalog installs).

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createWorld, loadPack, validatePack, type PackResolver } from "@lexiconlang/packs";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..");
const guidePath = resolve(repoRoot, "docs-site/guide/authoring-packs.md");
const norsePath = resolve(repoRoot, "packages/bases/data/norse/norse.pack.json");

interface Example {
  name: string;
  text: string;
}

/** Extract each fenced JSON block immediately preceded by a pack-example marker. */
function packExamples(markdown: string): Example[] {
  const lines = markdown.split(/\r?\n/);
  const examples: Example[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const marker = /^<!--\s*pack-example:\s*([a-z0-9-]+)\s*-->\s*$/.exec(lines[i]!);
    if (!marker) continue;
    let cursor = i + 1;
    while (cursor < lines.length && lines[cursor]!.trim() === "") cursor += 1;
    expect(lines[cursor], `marker ${marker[1]} must be followed by a JSON fence`).toMatch(/^```json\s*$/);
    const start = cursor + 1;
    let end = start;
    while (end < lines.length && lines[end] !== "```") end += 1;
    expect(end, `fence after marker ${marker[1]} must close`).toBeLessThan(lines.length);
    examples.push({ name: marker[1]!, text: lines.slice(start, end).join("\n") });
  }
  return examples;
}

const norseText = readFileSync(norsePath, "utf8");
const examples = packExamples(readFileSync(guidePath, "utf8"));
const harborText = examples.find((e) => e.name === "harbor")?.text;
if (!harborText) throw new Error("missing harbor pack example");

const resolver: PackResolver = {
  async resolve(id: string, version: string) {
    if (id === "lexiconlang.bases.norse" && version === "0.1.0") {
      return loadPack(norseText, { resolver: this });
    }
    if (id === "example.harbor" && version === "1.0.0") {
      return loadPack(harborText, { resolver: this });
    }
    throw new Error(`unexpected dependency ${id}@${version}`);
  },
  async readAsset() {
    throw new Error("the authoring guide examples have no assets");
  },
};

describe("authoring-packs guide examples", () => {
  it("has from-scratch, extending, and base examples", () => {
    expect(examples.map((e) => e.name)).toEqual(["harbor", "harbor-night", "harbor-norse"]);
  });

  it.each(examples)("$name is a valid, loadable pack", ({ text }) => {
    const manifest = JSON.parse(text) as unknown;
    expect(validatePack(manifest)).toEqual([]);
  });

  it.each(examples)("$name resolves its dependencies when loaded", async ({ name, text }) => {
    const loaded = await loadPack(text, { resolver });
    expect(loaded.manifest.formatVersion).toBe(1);
    const expected: Record<string, string[]> = {
      harbor: [],
      "harbor-night": ["example.harbor"],
      "harbor-norse": ["lexiconlang.bases.norse"],
    };
    expect(loaded.dependencies.map((p) => p.manifest.id)).toEqual(expected[name] ?? []);
  });

  it.each(examples)("$name's generators run in a world", async ({ text }) => {
    const loaded = await loadPack(text, { resolver });
    const world = createWorld({ seed: "guide-examples" });
    for (const dependency of loaded.dependencies) world.use(dependency);
    world.use(loaded);
    for (const generator of loaded.manifest.generators) {
      const result = world.generate(generator.id, "guide-key");
      expect(result).toBeDefined();
    }
  });
});

# @lexiconlang/catalog

The built-in pack catalog aggregates all shipped LexiconLang v1 pack manifests
into one browser-safe package. It is the foundation for the CLI, MCP server and
docs playground.

```bash
pnpm add @lexiconlang/catalog
```

```ts
import { createBuiltinWorld } from "@lexiconlang/catalog";

const world = createBuiltinWorld({ seed: "1" });
console.log(world.list().length);
console.log(world.generate("lexiconlang.pirates/generator/ship-name", "k"));
console.log(world.roll("lexiconlang.pirates/table/sea-encounter", "k"));
```

The package imports each manifest via its package specifier with
`with { type: "json" }`; there are no `node:*` imports or filesystem reads.

## Ordering

`builtinManifests()` / `builtinPacks()` use a fixed order: the 16 base packs in
`BASE_SLUGS` order, then the genre packs alphabetically by pack id. This order
installs dependencies before dependants, so every pack can co-exist in one
world.

## World table API

`@lexiconlang/packs` exposes two additive `World` methods:

- `tables(): readonly TableDescriptor[]` — sorted by id; each descriptor has
  `id`, `pack`, `mode` (`"weighted"` or `"dice"`) and `entries`.
- `roll(tableId, key, index?): TableRoll` — deterministic from
  `ctx.child("table:"+tableId).child("key:"+key)` and, for indexed rolls,
  `.child("item:"+index)`. Unknown table ids throw `PackValidationError` with
  code `REFERENCE`.

## Uniform manifest exports

Every genre pack with exactly one v1 manifest exports it as `./pack.json`
(for example `@lexiconlang/pirates/pack.json`). Base manifests remain under
`@lexiconlang/bases/data/<slug>/<slug>.pack.json`.

## Exclusion

`lexiconlang.modern` is excluded: its `modern.pack.json` is a legacy data
bundle rather than a v1 manifest and fails `definePack` validation. It is
listed in `EXCLUDED_BUILTIN_PACK_IDS` and covered by a named test; use
`@lexiconlang/modern` directly for its runtime generators.

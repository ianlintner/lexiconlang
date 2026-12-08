# @lexiconlang/catalog

Built-in pack catalog: browser-safe aggregation of all shipped LexiconLang v1
pack manifests, and one-call assembly of a deterministic world.

```bash
pnpm add @lexiconlang/catalog
```

```ts
import { createBuiltinWorld } from "@lexiconlang/catalog";

const world = createBuiltinWorld({ seed: "1" });
console.log(world.list().length); // 189 generators
console.log(world.generate("lexiconlang.pirates/generator/ship-name", "k"));
console.log(world.roll("lexiconlang.pirates/table/sea-encounter", "k"));
```

No `node:*` imports and no filesystem reads: manifests are imported through
their published package specifiers with `with { type: "json" }` (base packs via
`@lexiconlang/bases/data/<slug>/<slug>.pack.json`).

## API

- `builtinManifests(): readonly PackManifestV1[]` — order: 16 base packs in
  `BASE_SLUGS` order, then genre packs alphabetically by pack id.
- `builtinPacks(): readonly LoadedPack[]` — validated and memoized, same order,
  with dependencies installed before dependants.
- `createBuiltinWorld({ seed }): World` — world with all catalog packs installed;
  `list()`, `describe()`, `generate()`, `generateItem()`, `tables()` and
  `roll()` are ready to use.
- `BUILTIN_MANIFESTS`, `BUILTIN_PACK_IDS`, `EXCLUDED_BUILTIN_PACK_IDS`.

## Table API in `@lexiconlang/packs`

`World.tables()` returns `{ id, pack, mode, entries }` descriptors sorted by id.
`World.roll(tableId, key, index?)` derives randomness from
`ctx.child("table:"+tableId).child("key:"+key)`, adding
`.child("item:"+index)` when an index is supplied. Unknown ids throw a
`PackValidationError` with code `REFERENCE`.

## Exclusion

`lexiconlang.modern` ships a `pack.json` export, but its file is a legacy data
bundle (top-level `givenMale`, `grammars`, …) rather than a v1 pack manifest;
`definePack` rejects it. It is explicitly listed in
`EXCLUDED_BUILTIN_PACK_IDS` and asserted by a named test instead of being
silently dropped. Use `@lexiconlang/modern`'s runtime generators directly.

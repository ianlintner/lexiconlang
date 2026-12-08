# @lexiconlang/cli

Command-line companion for LexiconLang: build Markov models, scaffold and
validate packs, and explore the built-in catalog.

```bash
pnpm add -g @lexiconlang/cli
# or: npx @lexiconlang/cli <command>
```

## Commands

- `build-markov <input.json> --out <model.json>` — train a portable Markov model.
- `scaffold-pack <name> [--dir <packages>]` — create a pack package skeleton.
- `validate-pack <file> [--root <dir>]` — validate a `*.pack.json` manifest.
- `list [--pack <packId>] [--pack-file <path>] [--json]` — list packs, generator
  ids and table ids.
- `describe <id> [--seed <s>] [--pack-file <path>] [--json]` — describe a
  generator or table and show a deterministic example (default seed: `example`).
- `generate <generatorId> [--seed <s>] [--count <n>] [--key <k>]
  [--pack-file <path>] [--json | --format json|md|csv]` — deterministic
  generation with JSON/Markdown/CSV output.
- `roll <tableId> [--seed <s>] [--count <n>] [--key <k>] [--pack-file <path>]
  [--json | --format json|md|foundry]` — deterministic table rolls and Foundry
  VTT RollTable export.

## `list`

Built-in packs come from `@lexiconlang/catalog`'s `createBuiltinWorld({ seed })`.
`--pack <packId>` is a filter (never a path); unknown ids exit `3`.
`--pack-file <path>` loads one third-party `*.pack.json` (root = the file's
directory) on top of the built-in world. The catalog's explicitly excluded
legacy bundle (`lexiconlang.modern`) is listed with zero generator/table counts
for discoverability; it has no v1 descriptors.

`--json` prints exactly one newline-terminated JSON document:

```json
{
  "packs": [{ "id": "lexiconlang.pirates", "version": "0.1.0", "generators": 12, "tables": 2 }],
  "generators": [{ "id": "...", "pack": "...", "version": "...", "engine": "...", "profile": "v1", "tags": [], "input": "none", "output": "string", "portable": true, "description": "..." }],
  "tables": [{ "id": "...", "pack": "...", "mode": "weighted", "entries": 14 }]
}
```

All three arrays are sorted by `id`. Text mode prints one section per pack with
its generator and table ids.

```bash
lexiconlang list --pack lexiconlang.pirates
lexiconlang list --pack-file ./my-pack.pack.json --json
```

## `describe`

`<id>` may be a generator or a table id. The `example` is generated with
`world.generate(id, "example")` or `world.roll(id, "example")`.

Generator JSON shape (stable key order):

```json
{
  "kind": "generator", "id": "...", "pack": "...", "version": "...",
  "engine": "...", "profile": "v1", "tags": [], "input": "none",
  "output": "string", "portable": true, "description": "...", "example": "..."
}
```

Table JSON shape:

```json
{
  "kind": "table", "id": "...", "pack": "...",
  "mode": "weighted", "entries": 3, "example": { "text": "...", "table": "...", "entry": "...", "children": [] }
}
```

No JSON Schema currently defines a descriptor `output` *kind* (the schemas in
`@lexiconlang/packs/schema` describe whole generator/table manifest entries),
so `outputSchema` is omitted rather than invented. This will be added when an
output-kind schema exists.

```bash
lexiconlang describe lexiconlang.pirates/generator/ship-name --json
lexiconlang describe lexiconlang.pirates/table/sea-encounter --seed voyage-7
```

## Exit codes

| Code | Meaning |
| ---- | ------- |
| 0 | Success |
| 1 | Unexpected/internal error |
| 2 | Usage error (unknown command, missing/invalid argument) |
| 3 | Unknown generator/table/pack id |
| 4 | Pack load/validation failure (invalid manifest or unreadable `--pack-file`) |

Diagnostics are written to stderr; `--json` writes only the JSON document to
stdout.

## `generate` and `roll`

`generate <generatorId>` and `roll <tableId>` are deterministic by seed and
share the same flags: `--seed <s>` (default `"0"`), `--count <n>` (default
`1`, integer `1..1000` else exit `2`), `--key <k>` (default `"cli"`),
`--pack-file <path>`, and `--json` (same as `--format json`).

```bash
lexiconlang generate lexiconlang.pirates/generator/ship-name --seed 1 --count 3 --json
lexiconlang generate lexiconlang.pirates/generator/ship-name --seed 1 --count 3 --format csv
lexiconlang roll lexiconlang.pirates/table/sea-encounter --seed 1 --count 2 --json
lexiconlang roll lexiconlang.pirates/table/sea-encounter --format foundry
```

`generate` uses `world.generateItem(id, key, i)` and supports `json`, `md` and
`csv`; `roll` uses `world.roll(tableId, key, i)` and supports `json`, `md` and
`foundry`. The default format is plain text: one result per line.

```json
{ "seed": "1", "generator": "lexiconlang.pirates/generator/ship-name", "key": "cli", "count": 3, "results": ["Storm Petrel", "Golden Albatross", "The Keel of the Shoals"] }
{ "seed": "1", "table": "lexiconlang.pirates/table/sea-encounter", "key": "cli", "count": 2, "results": [{ "table": "...", "entry": "trader", "text": "...", "children": [] }] }
```

Output rules:

- Text: one result per line (strings as-is, objects as compact JSON; for
  `roll`, one `text` per line).
- `md`: a `# <id>` heading and a numbered list.
- `csv` (`generate` only, RFC 4180): string results => `index,value`; object
  results => `index` plus the sorted union of top-level keys, nested values
  JSON-encoded.
- `foundry` (`roll` only): the table itself as a Foundry VTT v12 RollTable
  document, ignoring seed/count/key.

Because result `i` comes from its own derived context, result `i` never depends
on `--count`: a `--count 3` run is a prefix of a `--count 5` run, and identical
arguments always print byte-identical output.

Foundry mapping: a weighted table exports its entry weights (default `1`) as
cumulative `range`s from `1` and formula `1d<total weight>`; a dice table
exports its entry `range`s and formula `<count>d<sides>` (`+m`/`-m` when the
modifier is non-zero). `description` is
`Exported from lexiconlang <pack id>@<version>`. Limitation: only entries whose
result is literal text export that text — every other result kind exports the
entry `key` as the Foundry result text.

Unknown ids exit `3`; bad flag combinations (e.g. `--json --format csv`,
`roll --format csv`) exit `2`.


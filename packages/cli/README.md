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

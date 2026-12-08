# @lexiconlang/cli

Command-line tool for working with Lexiconlang outside of a running app.

```bash
pnpm add -g @lexiconlang/cli
# or use directly via npx:
npx @lexiconlang/cli ...
```

Provides the `lexiconlang` binary with the commands documented below.

## `build-markov`

Train a Markov model from a corpus and save the precomputed JSON model.

```bash
lexiconlang build-markov ./corpora/welsh-towns.json --out ./models/welsh.json \
  --order 3 \
  --min-length 4 \
  --max-length 12 \
  --reject-substrings-of-length 5
```

### Corpus formats

- JSON `string[]`: `["aberffraw", "betws", ...]`
- JSON weighted: `[{ "word": "betws", "weight": 3 }, ...]`
- Newline-delimited text (`#` lines ignored)

### Why pre-train?

Training is deterministic but not free — for large corpora it adds startup
time. Pre-compute once, commit the JSON, import as a module.

```ts
import welshModel from "./models/welsh.json";
import { markov } from "@lexiconlang/markov";

const townName = markov(welshModel);
```

## `scaffold-pack`

Generate a new genre-pack package skeleton in your workspace.

```bash
lexiconlang scaffold-pack noir --dir ./packages
```

Creates `./packages/noir/` with:

- `package.json` (workspace-ready)
- `tsconfig.json` (extending the workspace base)
- `src/index.ts` (with example generators)
- `src/data.ts` (placeholder weighted lists)
- `README.md`

Edit, fill in your morphemes and templates, and you have a new pack that
plays nicely with the rest of the ecosystem.

## `list`

List the built-in catalog (plus an optional third-party pack) with `--pack`
as an id filter and `--pack-file` as a loader:

```bash
lexiconlang list --pack lexiconlang.pirates
lexiconlang list --json | jq '.packs | length'
lexiconlang list --pack-file ./my-pack.pack.json --json
```

`--json` emits one newline-terminated document with stable key order:
`{ "packs": [{ "id", "version", "generators", "tables" }], "generators": GeneratorDescriptor[], "tables": TableDescriptor[] }`.
Every array is sorted by `id`. The catalog's excluded legacy bundle
(`lexiconlang.modern`) appears in `packs` with zero counts because it has no v1
descriptors. An unknown `--pack` id exits `3`.

## `describe`

Describe a generator or table id, with a deterministic example:

```bash
lexiconlang describe lexiconlang.pirates/generator/ship-name --json
lexiconlang describe lexiconlang.pirates/table/sea-encounter --seed voyage-7
```

Generator output: `{ "kind": "generator", ...GeneratorDescriptor, "example": ... }`.
Table output: `{ "kind": "table", ...TableDescriptor, "example": TableRoll }`.
The default seed is `"example"`, and `--pack-file` adds a third-party pack.
No JSON Schema currently describes an individual `output` kind, so
`outputSchema` is omitted (the schemas in `@lexiconlang/packs/schema` describe
whole manifest entries, not output values).

## Exit codes

| Code | Meaning |
| ---- | ------- |
| 0 | success |
| 1 | unexpected/internal error |
| 2 | usage error (unknown command, missing/invalid argument) |
| 3 | unknown generator/table/pack id |
| 4 | pack load/validation failure (`PackValidationError`, invalid manifest or unreadable file) |

JSON goes to stdout; diagnostics go to stderr.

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

## `generate`

Generate deterministic results from a generator id:

```bash
lexiconlang generate lexiconlang.pirates/generator/ship-name --seed 1 --count 3
lexiconlang generate lexiconlang.pirates/generator/ship-name --seed 1 --count 3 --json
lexiconlang generate lexiconlang.pirates/generator/ship-name --seed 1 --count 3 --format csv
lexiconlang generate lexiconlang.pirates/generator/ship-name --seed 1 --count 3 --format md
```

Flags: `--seed <s>` (default `"0"`), `--count <n>` (default `1`, an integer
in `1..1000`, otherwise exit `2`), `--key <k>` (default `"cli"`),
`--pack-file <path>`, and `--json` (identical to `--format json`). Available
formats are `json`, `md` and `csv`; the default (no format flag) is text.
`--json` combined with a different `--format` is a usage error (exit `2`).

Result `i` is exactly `world.generateItem(id, key, i)` on
`createBuiltinWorld({ seed })` with the seed passed through as the exact string
given. Each item draws from its own derived context, so **result `i` does not
depend on `--count`**: a `--count 3` run is always a prefix of a `--count 5`
run, and the same arguments always produce byte-identical stdout.

### Output shapes

Text (default): one result per line; string results are printed as-is and
object results as compact JSON.

```text
Storm Petrel
Golden Albatross
The Keel of the Shoals
```

`--json` / `--format json`: one newline-terminated document, stable key order
(`seed` is always a string):

```json
{ "seed": "1", "generator": "lexiconlang.pirates/generator/ship-name", "key": "cli", "count": 3, "results": ["Storm Petrel", "Golden Albatross", "The Keel of the Shoals"] }
```

`--format md`: a `# <generatorId>` heading and a numbered list; object results
are rendered as compact JSON in backticks.

```markdown
# lexiconlang.pirates/generator/ship-name

1. Storm Petrel
2. Golden Albatross
```

`--format csv` (RFC 4180, CRLF line endings): string results use the header
`index,value`. When every result is an object, the header is `index` followed
by the sorted union of the top-level keys of all results; missing keys are
empty, and nested (array/object) values are JSON-encoded. Fields containing a
comma, quote, CR or LF are quoted and inner quotes doubled.

```csv
index,value
1,Storm Petrel
2,Golden Albatross
```

## `roll`

Roll a table id:

```bash
lexiconlang roll lexiconlang.pirates/table/sea-encounter --seed 1 --count 2 --json
lexiconlang roll lexiconlang.pirates/table/sea-encounter --format md
lexiconlang roll lexiconlang.pirates/table/sea-encounter --format foundry
```

Flags are the same as `generate` (`--seed` default `"0"`, `--count` default
`1`, `--key` default `"cli"`, `--pack-file`, `--json`). Formats are `json`,
`md` and `foundry`; the default is text. Roll `i` is
`world.roll(tableId, key, i)`, with the same count-independence and
byte-identical determinism guarantees as `generate`.

Text prints one roll's `text` per line. `--json` prints

```json
{ "seed": "1", "table": "lexiconlang.pirates/table/sea-encounter", "key": "cli", "count": 2, "results": [{ "table": "...", "entry": "trader", "text": "...", "children": [] }] }
```

`--format md` prints a `# <tableId>` heading and a numbered list of roll texts.

### `--format foundry`

Exports **the table itself** (not rolls) as a Foundry VTT v12 RollTable
document; `--seed`, `--count` and `--key` are ignored (they are still
validated). Output is one newline-terminated JSON document:

```json
{
  "name": "lexiconlang.pirates/table/sea-encounter",
  "description": "Exported from lexiconlang lexiconlang.pirates@0.1.0",
  "formula": "1d33",
  "replacement": true,
  "displayRoll": true,
  "results": [
    { "type": "text", "text": "A laden merchant vessel flying unfamiliar colors.", "weight": 4, "range": [1, 4], "drawn": false }
  ]
}
```

Mapping (pinned):

- **Weighted tables**: `weight` is the entry weight as given (default `1`),
  `range` values are cumulative starting at `1`, and `formula` is
  `1d<total weight>`.
- **Dice tables**: `range` is the entry range as given and `formula` is
  `<count>d<sides>`, followed by `+<m>` / `-<m>` when the modifier is non-zero
  (e.g. `2d6`, `1d4-1`).
- `description` is `Exported from lexiconlang <pack id>@<version>`.

**Limitation**: Foundry text results can only carry a string. An entry whose
result is a literal text (`{"type": "text"}`) exports that text; any other
result kind (table, generator, grammar, sequence, roll) exports the entry
`key` instead. Those entries therefore roll their key in Foundry rather than
their generated text.

## Exit codes

| Code | Meaning |
| ---- | ------- |
| 0 | success |
| 1 | unexpected/internal error |
| 2 | usage error (unknown command, missing/invalid argument) |
| 3 | unknown generator/table/pack id |
| 4 | pack load/validation failure (`PackValidationError`, invalid manifest or unreadable file) |

JSON goes to stdout; diagnostics go to stderr.

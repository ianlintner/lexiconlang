# Authoring packs

`@lexiconlang/packs` reads declarative `*.pack.json` files. Data lives in JSON; TypeScript facades only narrow its API. All example data below is original CC0-1.0.

## From scratch

Create `harbor.pack.json`:

<!-- pack-example: harbor -->

```json
{
  "$schema": "https://lexiconlang.dev/schemas/pack-v1.schema.json",
  "formatVersion": 1,
  "id": "example.harbor",
  "version": "1.0.0",
  "license": "CC0-1.0",
  "description": "Original fictional harbor names",
  "provenance": [{
    "id": "original", "source": "original:example.harbor", "title": "Harbor names",
    "creator": "Pack author", "license": "CC0-1.0",
    "attribution": "Original example data", "modifications": "None",
    "files": ["harbor.pack.json"]
  }],
  "depends": [], "extends": [], "requires": ["language-v1"],
  "cultures": [{
    "id": "example.harbor/culture/dock",
    "glyphs": { "classes": { "C": ["m", "n", "s"], "V": ["a", "e", "i"] },
                "syllables": [["C V", 1]], "wordShapes": [["2", 1]] },
    "meaningPacks": [],
    "templates": { "ship": [{ "value": { "kind": "literal", "form": "Quiet Wake", "translation": "calm" }, "weight": 1 }] }
  }],
  "meaningPacks": [], "grammars": [], "tables": [], "corpora": [], "markovModels": [],
  "generators": [{
    "id": "example.harbor/generator/ship", "engine": "name-v1",
    "culture": "example.harbor/culture/dock", "kind": "ship",
    "description": "Harbor ship names", "tags": ["ship"], "output": "translated-name-v1"
  }]
}
```

Validate and run it:

```sh
lexiconlang validate-pack harbor.pack.json
```

```ts
import { createWorld, definePack } from "@lexiconlang/packs";
import pack from "./harbor.pack.json" with { type: "json" };

const world = createWorld({ seed: "campaign-7" }).use(definePack(pack));
console.log(world.generate("example.harbor/generator/ship", "hero-1"));
```

Use `loadPack(text)` for JSON text and asset-backed packs. It checks the schema, duplicate keys, provenance, references, dependency versions and asset SHA-256 hashes. `definePack()` is the synchronous, asset-free path.

## Extending an existing pack

Install the base pack first, then list it in `extends` and reference the parent culture explicitly:

<!-- pack-example: harbor-night -->

```json
{
  "formatVersion": 1, "id": "example.harbor-night", "version": "1.0.0",
  "license": "CC0-1.0", "description": "Night harbor names",
  "provenance": [{ "id": "original", "source": "original:example.harbor-night",
    "title": "Night names", "creator": "Pack author", "license": "CC0-1.0",
    "attribution": "Original derivative data", "modifications": "Added night names",
    "files": ["harbor-night.pack.json"] }],
  "depends": [], "extends": [{ "id": "example.harbor", "version": "1.0.0" }],
  "requires": ["language-v1"],
  "cultures": [{
    "id": "example.harbor-night/culture/dock",
    "extends": "example.harbor/culture/dock",
    "templates": { "ship": [{ "value": { "kind": "literal", "form": "Night Tide", "translation": "dark water" }, "weight": 1 }] }
  }],
  "meaningPacks": [], "grammars": [], "tables": [], "corpora": [], "markovModels": [],
  "generators": []
}
```

Install both packs before use: `world.use(base).use(child)`. `depends` makes resources available; `extends` additionally authorizes per-resource `extends`. Child fields override inherited fields; cycles and ID collisions fail the whole `use()` without mutating the world.

## Using a base

A *base* supplies phonotactics and naming shapes but deliberately ships no
genre meanings (`packages/bases/src/registry.ts`: `cultureFor()` leaves
`meaningPacks` empty, and `basePack()` exposes each base as a culture at
`<base pack id>/culture/default`). A genre pack declares the base as a
dependency, inherits the base culture with `extends`, and then contributes its
own meaning packs and templates. The base is declared in `extends` (a dependency list that
also authorizes inheritance), and the child culture inherits
`<base pack id>/culture/default`. Here `lexiconlang.bases.norse` is a CC0-1.0
fiction-inspired base shipped with the repository:

<!-- pack-example: harbor-norse -->

```json
{
  "formatVersion": 1,
  "id": "example.harbor-norse",
  "version": "1.0.0",
  "license": "CC0-1.0",
  "description": "Harbor names built on the fictional Norse base phonotactics",
  "provenance": [{
    "id": "original", "source": "original:example.harbor-norse", "title": "Harbor Norse names",
    "creator": "Pack author", "license": "CC0-1.0",
    "attribution": "Original example data; base pack is separately CC0-1.0",
    "modifications": "Added harbor meanings and ship templates",
    "files": ["harbor-norse.pack.json"]
  }],
  "depends": [],
  "extends": [{ "id": "lexiconlang.bases.norse", "version": "0.1.0" }],
  "requires": ["language-v1", "bases-v1"],
  "cultures": [{
    "id": "example.harbor-norse/culture/harbor",
    "extends": "lexiconlang.bases.norse/culture/default",
    "templates": {
      "ship": [{ "value": { "kind": "literal", "form": "Salt Wake", "translation": "salty trail" }, "weight": 1 }]
    }
  }],
  "meaningPacks": [{
    "id": "example.harbor-norse/meaning-pack/harbor",
    "version": "1.0.0",
    "meanings": [{
      "id": "example.harbor-norse/meaning/harbor",
      "class": "noun", "tags": ["place", "water"], "label": "harbor"
    }]
  }],
  "grammars": [], "tables": [], "corpora": [], "markovModels": [],
  "generators": [{
    "id": "example.harbor-norse/generator/ship", "engine": "name-v1",
    "culture": "example.harbor-norse/culture/harbor", "kind": "ship",
    "description": "Ship names using inherited base phonotactics", "tags": ["ship"],
    "output": "translated-name-v1"
  }]
}
```

Install the base before the child: `world.use(definePack(norseBase)).use(child)`.
The base is declared in `extends`, which makes it resolvable and authorizes
inheritance from its default culture. Culture `extends` layers the child's
glyph classes and templates on top of the inherited base phonotactics; the
pack-level meaning packs and templates supply the genre meanings. See
`packages/bases/src/registry.ts` for the `basePack()`/`cultureFor()` contract.
A culture's own `meaningPacks` is not an ID reference list; leave it out and
declare reusable packs at the top level as shown here. A cross-pack
`extends` target must be declared in `depends` or `extends` or validation
fails.

## From the command line

`lexiconlang` (from `@lexiconlang/cli`) can validate the pack and show what it
contains before any TypeScript is written. With the `harbor.pack.json` from
"From scratch" in the current directory (the CLI refuses pack paths outside
the working directory):

```sh
lexiconlang validate-pack harbor.pack.json
```

```text
valid example.harbor@1.0.0 ad842dd35e73c74b6ec03b4aa18cce9781d78cb8b34a4a15ac96af1e46710833
```

`list --pack-file` loads a third-party manifest alongside the built-in catalog
and filters the listing by pack id:

```sh
lexiconlang list --pack-file harbor.pack.json --pack example.harbor --json
```

```json
{"packs":[{"id":"example.harbor","version":"1.0.0","generators":1,"tables":0}],"generators":[{"id":"example.harbor/generator/ship","pack":"example.harbor","version":"1.0.0","engine":"name-v1","profile":"v1","tags":["ship"],"input":"none","output":"translated-name-v1","portable":true,"description":"Harbor ship names"}],"tables":[]}
```

`describe` prints a descriptor with a deterministic example (optionally with
`--seed`); the default seed is `"example"`:

```sh
lexiconlang describe example.harbor/generator/ship --pack-file harbor.pack.json --json
```

```json
{"kind":"generator","id":"example.harbor/generator/ship","pack":"example.harbor","version":"1.0.0","engine":"name-v1","profile":"v1","tags":["ship"],"input":"none","output":"translated-name-v1","portable":true,"description":"Harbor ship names","example":{"form":"Quiet Wake","translation":"calm","language":"example.harbor/culture/dock","parts":[{"form":"Quiet Wake","meaning":"calm"}]}}
```

`generate` derives each result independently from the same seed and a stable
derivation path, so a `--count 3` run is always a prefix of a longer run:

```sh
lexiconlang generate example.harbor/generator/ship --seed 7 --count 2 --pack-file harbor.pack.json --json
```

```json
{"seed":"7","generator":"example.harbor/generator/ship","key":"cli","count":2,"results":[{"form":"Quiet Wake","translation":"calm","language":"example.harbor/culture/dock","parts":[{"form":"Quiet Wake","meaning":"calm"}]},{"form":"Quiet Wake","translation":"calm","language":"example.harbor/culture/dock","parts":[{"form":"Quiet Wake","meaning":"calm"}]}]}
```

`roll --format foundry` exports a table as a Foundry VTT v12 RollTable (the
seed, count and key flags do not affect an export). The example pack has no
tables, so the built-in pirate table is used here:

```sh
lexiconlang roll lexiconlang.pirates/table/sea-encounter --format foundry
```

```json
{"name":"lexiconlang.pirates/table/sea-encounter","description":"Exported from lexiconlang lexiconlang.pirates@0.1.0","formula":"1d33","replacement":true,"displayRoll":true,"results":[{"type":"text","text":"A laden merchant vessel flying unfamiliar colors.","weight":4,"range":[1,4],"drawn":false},{"type":"text","text":"A naval patrol scans the horizon for contraband.","weight":3,"range":[5,7],"drawn":false},{"type":"text","text":"A derelict ship drifts, its sails half-furled.","weight":3,"range":[8,10],"drawn":false},{"type":"text","text":"A squall rolls in; the rigging groans.","weight":3,"range":[11,13],"drawn":false},{"type":"text","text":"A thick fog swallows the sea; a bell tolls unseen.","weight":3,"range":[14,16],"drawn":false},{"type":"text","text":"A raider closes fast under black canvas.","weight":3,"range":[17,19],"drawn":false},{"type":"text","text":"Hidden rocks break the surf ahead.","weight":2,"range":[20,21],"drawn":false},{"type":"text","text":"A castaway waves from a speck of a boat.","weight":2,"range":[22,23],"drawn":false},{"type":"text","text":"A great shadow passes beneath the hull.","weight":2,"range":[24,25],"drawn":false},{"type":"text","text":"An uncharted island rises from the haze.","weight":2,"range":[26,27],"drawn":false},{"type":"text","text":"A smuggler's skiff slips between the waves.","weight":2,"range":[28,29],"drawn":false},{"type":"text","text":"A crate of unknown cargo bobs in the swell.","weight":1,"range":[30,30],"drawn":false},{"type":"text","text":"A pale light dances on the water; the crew falls silent.","weight":1,"range":[31,31],"drawn":false},{"type":"text","text":"The sea goes glass-calm, and the hours stretch long.","weight":2,"range":[32,33],"drawn":false}]}
```

Details, other formats and exit codes are in
[the CLI reference](../packages/cli.md).

## Using packs from an agent (MCP)

The `@lexiconlang/mcp` stdio server exposes the same catalog and loaded packs
as tools (`list_packs`, `describe_generator`, `generate`, `roll_table`,
`load_pack`, ...). Configure it in Claude Desktop or Hermes and ask an agent
to generate from a pack by id; see [the MCP package guide](../packages/mcp.md).

## Determinism

`World.generate(id, key)` always derives randomness from `ctx.child("generator:"+id).child("key:"+key)`; `generateItem(id, key, i)` adds `.child("item:"+i)`. Repeating a call with the same seed yields the same result, independent of call order. Portable grammar, table and Markov sampling use integer arithmetic and stable child labels; no changes are made to existing generator IDs or goldens.

## Licensing

Every manifest needs a provenance entry per shipped file. Acceptable data licenses are CC0-1.0, public domain with jurisdiction/basis, or CC-BY-4.0 with attribution and modification notes. Code facades are MIT.

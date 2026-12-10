# @lexiconlang/cli

## 0.3.1

### Patch Changes

- Updated dependencies [ef5df41]
  - @lexiconlang/packs@0.3.1
  - @lexiconlang/catalog@0.2.1

## 0.3.0

### Minor Changes

- 7724129: Add `generate` and `roll` commands. Both are deterministic by seed and take `--seed`, `--count` (1..1000, default 1), `--key` (default `cli`), `--pack-file` and `--json`. `generate` renders JSON, Markdown or RFC 4180 CSV (`--format json|md|csv`); `roll` renders JSON, Markdown or a Foundry VTT v12 RollTable document (`--format foundry`). A `--count 3` run is always a prefix of a `--count 5` run, and identical arguments produce byte-identical output.

### Patch Changes

- Updated dependencies [b9aedf2]
  - @lexiconlang/catalog@0.2.0
  - @lexiconlang/packs@0.3.0
  - @lexiconlang/modern@0.2.2

## 0.2.1

### Patch Changes

- Updated dependencies [7609b94]
- Updated dependencies [cac33e3]
- Updated dependencies [0942d8d]
  - @lexiconlang/packs@0.2.0
  - @lexiconlang/core@0.3.0
  - @lexiconlang/markov@0.2.1

## 0.2.0

### Minor Changes

- v0.3.0 alpha: complete rename to lexiconlang; CLI binary renamed from `content-gen` to `lexiconlang`; visual glyph systems for culture-specific writing (SVG, Unicode, Canvas renderers; fantasy & sci-fi presets).

### Patch Changes

- Updated dependencies
  - @lexiconlang/core@0.2.0
  - @lexiconlang/markov@0.2.0

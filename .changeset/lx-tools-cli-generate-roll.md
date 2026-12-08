---
"@lexiconlang/cli": minor
---

Add `generate` and `roll` commands. Both are deterministic by seed and take `--seed`, `--count` (1..1000, default 1), `--key` (default `cli`), `--pack-file` and `--json`. `generate` renders JSON, Markdown or RFC 4180 CSV (`--format json|md|csv`); `roll` renders JSON, Markdown or a Foundry VTT v12 RollTable document (`--format foundry`). A `--count 3` run is always a prefix of a `--count 5` run, and identical arguments produce byte-identical output.

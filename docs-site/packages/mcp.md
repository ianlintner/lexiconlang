# @lexiconlang/mcp

`@lexiconlang/mcp` is a stdio-only MCP server that lets agents drive the same
deterministic LexiconLang generation as the CLI. It builds a fresh built-in
world per call and loads third-party packs into the current session only.

## Install and configure

```bash
npx -y @lexiconlang/mcp
```

Claude Desktop (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "lexiconlang": {
      "command": "npx",
      "args": ["-y", "@lexiconlang/mcp"]
    }
  }
}
```

Hermes (`mcp_servers` in the config file):

```yaml
mcp_servers:
  lexiconlang:
    command: npx
    args: ["-y", "@lexiconlang/mcp"]
```

For a local checkout, run `pnpm build` and replace `npx` with
`node /abs/path/to/lexiconlang/packages/mcp/dist/bin.js`. stdout carries only
MCP protocol frames; logs go to stderr.

Set `LEXICONLANG_MCP_PACK_ROOT` to restrict `load_pack { path }` to a trusted
directory (default: the server's working directory).

## Tools

Errors are MCP tool errors with one stable `code`: `USAGE`, `UNKNOWN_ID`,
`PACK_INVALID`, `INTERNAL`.

- `list_packs {}` — `{ packs: [{ id, version, generators, tables }] }`.
- `list_generators { pack?: string }` — `GeneratorDescriptor[]`.
- `list_tables { pack?: string }` — `TableDescriptor[]`.
- `describe_generator { id, seed? }` — the same shape as
  `lexiconlang describe --json` for a generator or table. No `outputSchema`
  is emitted because the repository defines no descriptor result schema.
- `generate { id, seed, count? = 1, key? = "mcp" }` —
  `{ seed, generator, key, count, results: [{ value, index, path }] }`.
- `roll_table { id, seed, count? = 1, key? = "mcp" }` — the same envelope with
  `TableRoll` values.
- `build_language { base, seed, words? = 20, names? = 10 }` —
  `{ base, seed, lexicon: [{ meaning, form }], names }` from a `BASE_SLUGS`
  base; lexicon and name draws use `ctx.child("lexicon")` and `ctx.child("names")`.
- `load_pack { json | path }` — exactly one; `path` is rooted at
  `LEXICONLANG_MCP_PACK_ROOT`, escaping it is `PACK_INVALID`. Loaded packs are
  session-scoped.

`count` is 1..100, `words` is 1..200 and `names` is 1..50. Derivation paths in
results look like `generator:<id>/key:<k>/item:<i>` or
`table:<id>/key:<k>/item:<i>`, matching the CLI's key semantics with `mcp` as
the default key.

## Example

Ask the agent: "generate 3 ship names with the pirates pack, seed 42." It calls
`generate` with `id: "lexiconlang.pirates/generator/ship-name"`,
`seed: "42"`, `count: 3` and can reproduce the result from the echoed path.

See the [package README](https://github.com/ianlintner/lexiconlang/tree/main/packages/mcp)
for the full tool reference.

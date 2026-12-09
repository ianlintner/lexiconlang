# @lexiconlang/mcp

A stdio-only [Model Context Protocol](https://modelcontextprotocol.io/) server
that exposes LexiconLang's deterministic generators, tables and base languages
to agents. Every call builds a fresh built-in world, so results depend only on
the supplied seed, key and any packs loaded in the current server session.

## Install

```bash
npx -y @lexiconlang/mcp
# or add it as a dependency and run node node_modules/@lexiconlang/mcp/dist/bin.js
```

The server communicates over stdin/stdout using MCP JSON-RPC frames. All logs
go to stderr; stdout is reserved for the protocol.

## Claude Desktop

Add this to `claude_desktop_config.json` (macOS:
`~/Library/Application Support/Claude/claude_desktop_config.json`):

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

A local checkout can use `"command": "node", "args": ["/abs/path/to/lexiconlang/packages/mcp/dist/bin.js"]`
instead (run `pnpm build` first).

## Hermes

Add to the Hermes config (for example `~/.hermes/config.yaml`):

```yaml
mcp_servers:
  lexiconlang:
    command: npx
    args: ["-y", "@lexiconlang/mcp"]
```

For a local checkout, use `command: node` and the absolute `dist/bin.js` path.

## Configuration

`LEXICONLANG_MCP_PACK_ROOT` restricts `load_pack { path }` to one directory;
it defaults to the server's current working directory. Paths that escape the
root are rejected with `PACK_INVALID`.

## Tools

All tool errors are MCP tool errors with a stable `code`: `USAGE`,
`UNKNOWN_ID`, `PACK_INVALID`, or `INTERNAL`.

| Tool | Input | Result |
| --- | --- | --- |
| `list_packs` | `{}` | `{ packs: [{ id, version, generators, tables }] }` |
| `list_generators` | `{ pack?: string }` | `{ generators: GeneratorDescriptor[] }` |
| `list_tables` | `{ pack?: string }` | `{ tables: TableDescriptor[] }` |
| `describe_generator` | `{ id, seed? }` | same shape as `lexiconlang describe --json` (generator or table) |
| `generate` | `{ id, seed, count? (1..100), key? ("mcp") }` | `{ seed, generator, key, count, results: [{ value, index, path }] }` |
| `roll_table` | `{ id, seed, count? (1..100), key? ("mcp") }` | same envelope; `TableRoll` values |
| `build_language` | `{ base, seed, words? (1..200), names? (1..50) }` | `{ base, seed, lexicon: [{ meaning, form }], names }` |
| `load_pack` | exactly one of `{ json }` or `{ path }` | `{ id, version, generators, tables }` |

Input schemas are declared with zod for the SDK, so malformed argument types
are rejected by the SDK before a handler runs; the client then receives the
SDK's validation error rather than a `code`-tagged tool error. Handler-level
checks (ranges, unknown ids, invalid packs) return the stable `code` values
above. `load_pack` also preflights installation into a scratch world: a pack
whose id/version or resource ids collide with the session or built-ins is
rejected with `PACK_INVALID` and the session remains usable.

`base` must be one of `@lexiconlang/bases`' `BASE_SLUGS`. Every generation
result includes its derivation `path`, e.g.
`generator:lexiconlang.pirates/generator/ship-name/key:mcp/item:0`.
`load_pack` affects the current server session only; there is no mutable
generation state between other calls.

## Library API

```ts
import { createMcpServer, createToolSession } from "@lexiconlang/mcp";
const server = createMcpServer(createToolSession({ packRoot: process.cwd() }));
```

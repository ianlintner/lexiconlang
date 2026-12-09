import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

const repoRoot = resolve(import.meta.dirname, "../../..");
const bin = resolve(repoRoot, "packages/mcp/dist/bin.js");
const fixture = "packages/mcp/src/fixtures/mcp-test-fixture.pack.json";

let client: Client;
let transport: StdioClientTransport;

function parse(result: CallToolResult): Record<string, unknown> {
  expect(result.isError).not.toBe(true);
  return JSON.parse((result.content[0] as { text: string }).text) as Record<string, unknown>;
}

beforeAll(async () => {
  if (!existsSync(bin)) throw new Error(`run pnpm build first (missing ${bin})`);
  transport = new StdioClientTransport({
    command: process.execPath,
    args: [bin],
    cwd: repoRoot,
    env: { ...process.env as Record<string, string>, LEXICONLANG_MCP_PACK_ROOT: repoRoot },
    stderr: "pipe",
  });
  client = new Client({ name: "mcp-integration-test", version: "1.0.0" });
  await client.connect(transport);
}, 60_000);

afterAll(async () => {
  await client?.close();
  await transport?.close();
});

describe("stdio MCP server", () => {
  it("advertises all eight tools", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "build_language", "describe_generator", "generate", "list_generators",
      "list_packs", "list_tables", "load_pack", "roll_table",
    ]);
    for (const tool of tools) expect(tool.inputSchema.type).toBe("object");
  });

  it("calls every tool over stdio with stable shapes and determinism", async () => {
    const call = async (name: string, args: Record<string, unknown> = {}) =>
      parse(await client.callTool({ name, arguments: args }));

    const packs = await call("list_packs");
    expect((packs.packs as unknown[]).length).toBeGreaterThanOrEqual(30);

    const generators = await call("list_generators", { pack: "lexiconlang.pirates" });
    expect((generators.generators as unknown[]).length).toBeGreaterThan(0);
    const tables = await call("list_tables", { pack: "lexiconlang.pirates" });
    expect((tables.tables as unknown[]).length).toBeGreaterThan(0);

    const described = await call("describe_generator", { id: "lexiconlang.pirates/generator/ship-name", seed: "5" });
    expect(described).toMatchObject({ kind: "generator", id: "lexiconlang.pirates/generator/ship-name" });
    expect("outputSchema" in described).toBe(false);

    const generateArgs = { id: "lexiconlang.pirates/generator/ship-name", seed: "42", count: 2, key: "it" };
    const first = await call("generate", generateArgs);
    const second = await call("generate", generateArgs);
    expect(first).toEqual(second);
    expect(first).toMatchObject({ seed: "42", generator: generateArgs.id, key: "it", count: 2 });
    expect((first.results as readonly { path: string }[])[1].path)
      .toBe(`generator:${generateArgs.id}/key:it/item:1`);

    const rollArgs = { id: "lexiconlang.pirates/table/sea-encounter", seed: "42", count: 2 };
    const rolled = await call("roll_table", rollArgs);
    expect(rolled).toEqual(await call("roll_table", rollArgs));
    expect((rolled.results as readonly { path: string }[])[0].path).toBe(
      `table:${rollArgs.id}/key:mcp/item:0`,
    );

    const language = await call("build_language", { base: "norse", seed: "42", words: 2, names: 1 });
    expect(language).toEqual(await call("build_language", { base: "norse", seed: "42", words: 2, names: 1 }));
    expect((language.lexicon as unknown[]).length).toBe(2);
    expect((language.names as unknown[]).length).toBe(1);

    const loaded = await call("load_pack", { path: fixture });
    expect(loaded).toMatchObject({ id: "mcp.test.fixture", version: "1.0.0" });
    expect(loaded.generators).toContain("mcp.test.fixture/generator/harbor-sign");
    expect(loaded.tables).toContain("mcp.test.fixture/table/harbor");
    const generatedFromPack = await call("generate", {
      id: "mcp.test.fixture/generator/harbor-sign", seed: "1", key: "fixture",
    });
    expect((generatedFromPack.results as readonly unknown[]).length).toBe(1);

    const error = await client.callTool({
      name: "load_pack",
      arguments: { path: "../../etc/passwd" },
    });
    expect(error.isError).toBe(true);
    expect(JSON.parse((error.content[0] as { text: string }).text)).toMatchObject({ code: "PACK_INVALID" });
  }, 60_000);
});

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { BASE_SLUGS } from "@lexiconlang/bases";
import { ToolError, createToolSession, type ToolResult, type ToolSession } from "./tools.js";

const count = z.number().int().min(1).max(100).optional().describe("1..100 (default 1)");
const key = z.string().min(1).optional().describe("derivation key (default 'mcp')");
const base = z.enum(BASE_SLUGS as unknown as [string, ...string[]]).describe("one of BASE_SLUGS");

function ok(result: ToolResult): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(result) }] };
}

function fail(error: unknown): CallToolResult {
  const toolError = error instanceof ToolError
    ? error
    : new ToolError("INTERNAL", error instanceof Error ? error.message : String(error));
  const body = { code: toolError.code, message: toolError.message };
  return {
    content: [{ type: "text", text: JSON.stringify(body) }],
    isError: true,
  };
}

/** Wire the pure tool handlers into an MCP server. */
export function createMcpServer(session: ToolSession = createToolSession()): McpServer {
  const server = new McpServer({ name: "lexiconlang-mcp", version: "0.1.0" });

  const register = (name: string, description: string, schema: z.ZodObject<z.ZodRawShape>) => {
    server.registerTool(name, { description, inputSchema: schema.shape }, async (args: Record<string, unknown>) => {
      try {
        return ok(await session.call(name, args));
      } catch (error) {
        return fail(error);
      }
    });
  };

  register("list_packs", "List installed packs with generator and table counts", z.object({}));
  register("list_generators", "List generator descriptors, optionally filtered by pack", z.object({
    pack: z.string().min(1).optional().describe("pack id filter"),
  }));
  register("list_tables", "List table descriptors, optionally filtered by pack", z.object({
    pack: z.string().min(1).optional().describe("pack id filter"),
  }));
  register("describe_generator", "Describe a generator or table like `lexiconlang describe --json`", z.object({
    id: z.string().min(1).describe("generator or table id"),
    seed: z.string().optional().describe("example seed (default 'example')"),
  }));
  register("generate", "Generate deterministic items with a generator", z.object({
    id: z.string().min(1), seed: z.string().min(1), count, key,
  }));
  register("roll_table", "Roll deterministic items from a table", z.object({
    id: z.string().min(1), seed: z.string().min(1), count, key,
  }));
  register("build_language", "Build a sample lexicon and names from a built-in base", z.object({
    base, seed: z.string().min(1),
    words: z.number().int().min(1).max(200).optional().describe("1..200 (default 20)"),
    names: z.number().int().min(1).max(50).optional().describe("1..50 (default 10)"),
  }));
  register("load_pack", "Load a pack into this server session from JSON or a rooted path", z.object({
    json: z.string().optional().describe("pack manifest JSON (exactly one of json/path)"),
    path: z.string().optional().describe("path within LEXICONLANG_MCP_PACK_ROOT"),
  }));

  return server;
}

#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createMcpServer } from "./server.js";
import { createToolSession } from "./tools.js";

const server = createMcpServer(createToolSession({
  packRoot: process.env.LEXICONLANG_MCP_PACK_ROOT || process.cwd(),
}));
const transport = new StdioServerTransport();

server.server.oninitialized = () => {
  process.stderr.write("lexiconlang-mcp: ready\n");
};

await server.connect(transport);

#!/usr/bin/env node
// Redirect accidental console.log/info calls to stderr so MCP stdio JSON-RPC on stdout stays clean.
console.log = (...args: unknown[]) => console.error(...args);
console.info = (...args: unknown[]) => console.error(...args);

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { MCP_PORT, MCP_TRANSPORT } from "./config/env.js";
import { createMcpServer } from "./server.js";
import {
  connectToBackend,
  disconnectBackend,
} from "./mcp/utils/websoketClient.js";
import { startHttpMcpServer } from "./httpServer.js";

async function main() {
  const useHttp =
    process.argv.includes("--http") || MCP_TRANSPORT === "http";

  // Pre-warm backend WebSocket connection without blocking MCP startup.
  connectToBackend().catch((err) => {
    console.error("[excalidraw-mcp] Initial WS connection deferred:", err.message);
  });

  if (useHttp) {
    const httpServer = await startHttpMcpServer(MCP_PORT);
    const shutdown = () => {
      disconnectBackend();
      httpServer.close(() => process.exit(0));
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
    return;
  }

  const server = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);

  const shutdown = async () => {
    disconnectBackend();
    await server.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("[excalidraw-mcp] Fatal error:", error);
  disconnectBackend();
  process.exit(1);
});

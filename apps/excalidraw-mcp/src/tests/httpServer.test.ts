import test from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { startHttpMcpServer } from "../httpServer.js";

test("HTTP MCP server handles GET /mcp info, stateless POST, and stateful sessions", async () => {
  const httpServer = await startHttpMcpServer(0);
  const { port } = httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const infoRes = await fetch(`${baseUrl}/mcp`);
    assert.equal(infoRes.status, 200);
    const infoBody = (await infoRes.json()) as { status: string };
    assert.equal(infoBody.status, "ok");

    // Stateless POST without mcp-session-id
    const statelessRes = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
      }),
    });
    assert.equal(statelessRes.status, 200);
    const statelessBody = (await statelessRes.json()) as {
      result?: { tools: Array<{ name: string }> };
    };
    assert.ok(
      statelessBody.result?.tools.some((t) => t.name === "draw_shape")
    );

    // Stateful initialize + session header
    const initRes = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "http-test", version: "1.0.0" },
        },
      }),
    });
    assert.equal(initRes.status, 200);
    const sessionId = initRes.headers.get("mcp-session-id");
    assert.ok(sessionId);

    const unknownSessionRes = await fetch(`${baseUrl}/mcp`, {
      method: "GET",
      headers: { "mcp-session-id": "nonexistent-session" },
    });
    assert.equal(unknownSessionRes.status, 404);
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }
});

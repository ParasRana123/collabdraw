import { randomUUID } from "node:crypto";
import express, { Request, Response } from "express";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { createMcpServer } from "./server.js";

export async function startHttpMcpServer(port: number) {
  const app = express();
  app.use(express.json());

  // Allow browser-based MCP clients (e.g. MCP Inspector) to read mcp-session-id.
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Accept, mcp-session-id, mcp-protocol-version"
    );
    res.setHeader("Access-Control-Expose-Headers", "mcp-session-id");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  const streamableTransports = new Map<string, StreamableHTTPServerTransport>();
  const sseTransports = new Map<string, SSEServerTransport>();

  app.get("/", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      service: "excalidraw-mcp",
      endpoints: {
        streamableHttp: "/mcp",
        sse: "/sse",
        messages: "/messages",
        health: "/health",
      },
    });
  });

  app.get("/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      service: "excalidraw-mcp",
      transport: "streamable-http",
      activeSessions: streamableTransports.size + sseTransports.size,
    });
  });

  app.post("/mcp", async (req: Request, res: Response) => {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;

    if (sessionId) {
      const existingTransport = streamableTransports.get(sessionId);
      if (!existingTransport) {
        res.status(404).json({
          jsonrpc: "2.0",
          error: {
            code: -32001,
            message: "Session not found",
          },
          id: null,
        });
        return;
      }
      await existingTransport.handleRequest(req, res, req.body);
      return;
    }

    if (isInitializeRequest(req.body)) {
      let transport: StreamableHTTPServerTransport | undefined;
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (newSessionId) => {
          if (transport) {
            streamableTransports.set(newSessionId, transport);
          }
        },
      });

      transport.onclose = () => {
        if (transport?.sessionId) {
          streamableTransports.delete(transport.sessionId);
        }
      };

      const mcpServer = createMcpServer();
      await mcpServer.connect(transport);
      await transport.handleRequest(req, res, req.body);
      return;
    }

    // Stateless fallback for clients sending JSON-RPC requests without initializing a session.
    const statelessTransport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    const mcpServer = createMcpServer();
    res.on("close", () => {
      statelessTransport.close().catch(() => {});
      mcpServer.close().catch(() => {});
    });
    await mcpServer.connect(statelessTransport);
    await statelessTransport.handleRequest(req, res, req.body);
  });

  app.get("/mcp", async (req: Request, res: Response) => {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;

    if (sessionId) {
      const transport = streamableTransports.get(sessionId);
      if (!transport) {
        res.status(404).json({
          jsonrpc: "2.0",
          error: {
            code: -32001,
            message: "Session not found",
          },
          id: null,
        });
        return;
      }
      await transport.handleRequest(req, res);
      return;
    }

    // If an SSE client connects to /mcp with Accept: text/event-stream, open an SSE stream.
    if (req.headers.accept?.includes("text/event-stream")) {
      const transport = new SSEServerTransport("/messages", res);
      sseTransports.set(transport.sessionId, transport);
      res.on("close", () => {
        sseTransports.delete(transport.sessionId);
      });
      const mcpServer = createMcpServer();
      await mcpServer.connect(transport);
      return;
    }

    // Friendly response for direct browser/health GET /mcp requests.
    res.json({
      status: "ok",
      service: "excalidraw-mcp",
      message:
        "MCP Streamable HTTP endpoint is active. Send JSON-RPC POST requests to /mcp, or connect via SSE at /sse.",
    });
  });

  app.delete("/mcp", async (req: Request, res: Response) => {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;
    const transport = sessionId ? streamableTransports.get(sessionId) : undefined;
    if (!transport) {
      res.status(404).json({
        jsonrpc: "2.0",
        error: {
          code: -32001,
          message: "Session not found",
        },
        id: null,
      });
      return;
    }
    await transport.handleRequest(req, res);
  });

  app.get("/sse", async (_req: Request, res: Response) => {
    const transport = new SSEServerTransport("/messages", res);
    sseTransports.set(transport.sessionId, transport);
    res.on("close", () => {
      sseTransports.delete(transport.sessionId);
    });
    const mcpServer = createMcpServer();
    await mcpServer.connect(transport);
  });

  app.post("/messages", async (req: Request, res: Response) => {
    const sessionId = String(req.query.sessionId ?? "");
    const transport = sseTransports.get(sessionId);
    if (!transport) {
      res.status(404).json({ error: "SSE session not found" });
      return;
    }
    await transport.handlePostMessage(req, res, req.body);
  });

  return new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const httpServer = app.listen(port, () => {
      const address = httpServer.address();
      const boundPort =
        address && typeof address === "object" ? address.port : port;
      console.error(
        `Excalidraw MCP Streamable HTTP server listening on http://localhost:${boundPort}/mcp`
      );
      resolve(httpServer);
    });
  });
}

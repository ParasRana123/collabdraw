# CollabDraw / Excalidraw MCP Server (`excalidraw_mcp`)

Model Context Protocol (MCP) server for **CollabDraw**, enabling AI assistants to inspect, create, draw, and clear diagrams on collaborative rooms in real time.

## Prerequisites

1. Start the CollabDraw backends:
   - `http-backend` on `http://localhost:3002`
   - `ws-backend` on `ws://localhost:8080`
   - `excalidraw-frontend` (optional, to watch live updates on the canvas)
2. Copy `.env.example` to `.env` and configure:

```env
WS_URL=ws://localhost:8080
HTTP_URL=http://localhost:3002
JWT_TOKEN=<your-jwt-token>
MCP_TRANSPORT=stdio
MCP_PORT=4000
```

## Build & Run

```bash
# Build TypeScript
pnpm --filter excalidraw_mcp run build

# Run tests
pnpm --filter excalidraw_mcp run test

# Start stdio MCP server (default)
pnpm --filter excalidraw_mcp run start

# Start Streamable HTTP MCP server (http://localhost:4000/mcp)
pnpm --filter excalidraw_mcp run start:http
```

## MCP Capabilities

### Tools
| Tool | Description |
| --- | --- |
| `draw_shape` | Draws a validated shape (`rect`, `circle`, `oval`, `line`, `arrow`, `text`, `rhombus`) into a room |
| `draw_diagram` | Validates and draws a batch of shapes in sequence for flowcharts and architecture diagrams |
| `draw_from_prompt` | Parses a natural-language drawing prompt (e.g. `"draw a square of side 100 at distance 200 from center"`) and draws it |
| `list_shapes` | Lists all shapes in a room with their DB IDs and coordinates |
| `delete_shape` | Deletes a shape by numeric ID from a room |
| `clear_canvas` | Removes all shapes from a room and broadcasts the update to connected canvases |
| `get_room` | Looks up a room by its `slug` and returns its numeric `roomId` |
| `create_room` | Creates a new collaborative room (requires valid `JWT_TOKEN`) |

### Resources
- `collabdraw://shapes/schema` — Coordinate system and JSON schema reference for all canvas shapes
- `collabdraw://room/{roomId}/shapes` — Live shapes stored in a given room

### Prompts
- `create_diagram` — Guides the assistant through inspecting existing shapes and drawing non-overlapping diagrams

## Client Configuration (Claude Desktop / Cursor / Antigravity)

```json
{
  "mcpServers": {
    "collabdraw": {
      "command": "node",
      "args": ["<repo-root>/apps/excalidraw-mcp/build/index.js"],
      "env": {
        "WS_URL": "ws://localhost:8080",
        "HTTP_URL": "http://localhost:3002",
        "JWT_TOKEN": "<your-jwt-token>"
      }
    }
  }
}
```

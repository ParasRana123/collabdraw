import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SHAPES_REFERENCE } from "./schemas/shapes.js";
import { drawShapeTool } from "./tools/drawShape.js";
import { deleteShapeTool } from "./tools/deleteShape.js";
import { listShapesTool } from "./tools/listShapes.js";
import { drawDiagramTool } from "./tools/drawDiagram.js";
import { clearCanvasTool } from "./tools/clearCanvas.js";
import { createRoomTool, getRoomTool } from "./tools/rooms.js";
import { drawFromPromptTool } from "./tools/drawFromPrompt.js";

export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "excalidraw-mcp",
    version: "1.0.0",
  });

  server.tool(
    "draw_shape",
    "Draws a shape in a collaborative CollabDraw room. Supported shape_type values: rect, circle, oval, line, arrow, text, rhombus.",
    {
      shape_type: z
        .string()
        .describe(
          "Type of shape to draw: rect | circle | oval | line | arrow | text | rhombus"
        ),
      params: z
        .record(z.string(), z.any())
        .describe(
          "Shape parameters: rect(x,y,width,height), circle(x,y,radius), oval(x,y,width,height), line(x,y,x1,y1), arrow(x,y,x1,y1,headlen?), text(x,y,text,fontSize?,color?), rhombus(x1,y1,x2,y2)"
        ),
      roomId: z.string().describe("Numeric room ID for the collaborative session"),
    },
    async ({ shape_type, params, roomId }) => {
      const result = await drawShapeTool({ shape_type, params, roomId });

      if (!result.success) {
        return {
          isError: true,
          content: [
            { type: "text", text: `Failed to draw shape: ${result.message}` },
          ],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: `${result.message}\n${JSON.stringify(result.shape)}`,
          },
        ],
      };
    }
  );

  server.tool(
    "list_shapes",
    "Lists all shapes currently present in a collaborative CollabDraw room, including their IDs and coordinates",
    {
      roomId: z.string().describe("Numeric room ID for the collaborative session"),
    },
    async ({ roomId }) => {
      const result = await listShapesTool({ roomId });

      if (!result.success) {
        return {
          isError: true,
          content: [
            { type: "text", text: `Failed to list shapes: ${result.message}` },
          ],
        };
      }

      if (result.shapes.length === 0) {
        return {
          content: [{ type: "text", text: `No shapes found in room ${roomId}.` }],
        };
      }

      const shapesList = result.shapes
        .map((shape) => `- ${shape.type} (ID: ${shape.id}): ${JSON.stringify(shape)}`)
        .join("\n");

      return {
        content: [
          {
            type: "text",
            text: `Shapes in room ${roomId} (${result.shapes.length}):\n\n${shapesList}`,
          },
        ],
      };
    }
  );

  server.tool(
    "delete_shape",
    "Deletes a shape by its numeric ID from a collaborative CollabDraw room",
    {
      shapeId: z
        .union([z.number(), z.string()])
        .describe("Numeric ID of the shape to delete (from list_shapes or draw_shape)"),
      roomId: z.string().describe("Numeric room ID for the collaborative session"),
    },
    async ({ shapeId, roomId }) => {
      const result = await deleteShapeTool({ shapeId, roomId });

      if (!result.success) {
        return {
          isError: true,
          content: [{ type: "text", text: result.message }],
        };
      }

      return {
        content: [{ type: "text", text: result.message }],
      };
    }
  );

  server.tool(
    "draw_diagram",
    "Draws multiple validated shapes in sequence in a collaborative CollabDraw room (ideal for flowcharts, architecture diagrams, and wireframes).",
    {
      roomId: z.string().describe("Numeric room ID for the collaborative session"),
      shapes: z
        .array(
          z.object({
            shape_type: z
              .string()
              .describe(
                "Type of shape: rect | circle | oval | line | arrow | text | rhombus"
              ),
            params: z
              .record(z.string(), z.any())
              .describe("Parameters for the shape"),
          })
        )
        .min(1)
        .describe("Ordered list of shapes to draw on the canvas"),
    },
    async ({ roomId, shapes }) => {
      const result = await drawDiagramTool({ roomId, shapes });

      if (!result.success) {
        return {
          isError: true,
          content: [{ type: "text", text: result.message }],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: `${result.message}\nCreated IDs: ${
              result.createdIds.length > 0 ? result.createdIds.join(", ") : "none"
            }`,
          },
        ],
      };
    }
  );

  server.tool(
    "clear_canvas",
    "Removes all shapes from a collaborative CollabDraw room and updates connected canvases",
    {
      roomId: z.string().describe("Numeric room ID to clear"),
    },
    async ({ roomId }) => {
      const result = await clearCanvasTool({ roomId });

      if (!result.success) {
        return {
          isError: true,
          content: [{ type: "text", text: result.message }],
        };
      }

      return {
        content: [{ type: "text", text: result.message }],
      };
    }
  );

  server.tool(
    "get_room",
    "Looks up a collaborative CollabDraw room by its slug name and returns its numeric roomId",
    {
      slug: z.string().describe("Room slug / name"),
    },
    async ({ slug }) => {
      const result = await getRoomTool({ slug });

      if (!result.success) {
        return {
          isError: true,
          content: [{ type: "text", text: result.message }],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: `${result.message}\n${JSON.stringify(result.room)}`,
          },
        ],
      };
    }
  );

  server.tool(
    "create_room",
    "Creates a new collaborative CollabDraw room and returns its numeric roomId",
    {
      name: z
        .string()
        .min(3)
        .max(20)
        .describe("Unique room name / slug (3-20 characters)"),
    },
    async ({ name }) => {
      const result = await createRoomTool({ name });

      if (!result.success) {
        return {
          isError: true,
          content: [{ type: "text", text: result.message }],
        };
      }

      return {
        content: [{ type: "text", text: result.message }],
      };
    }
  );

  server.tool(
    "draw_from_prompt",
    "Parses a natural-language drawing prompt (e.g. 'draw a square of side 100 at distance 200 from center') and draws the resulting shapes in a CollabDraw room",
    {
      prompt: z.string().describe("Natural-language drawing instruction"),
      roomId: z.string().describe("Numeric room ID for the collaborative session"),
      canvasWidth: z
        .number()
        .optional()
        .describe("Optional canvas width (default 1200)"),
      canvasHeight: z
        .number()
        .optional()
        .describe("Optional canvas height (default 720)"),
    },
    async ({ prompt, roomId, canvasWidth, canvasHeight }) => {
      const result = await drawFromPromptTool({
        prompt,
        roomId,
        canvasWidth,
        canvasHeight,
      });

      if (!result.success) {
        return {
          isError: true,
          content: [{ type: "text", text: result.message }],
        };
      }

      return {
        content: [{ type: "text", text: result.message }],
      };
    }
  );

  server.resource(
    "shapes-schema",
    "collabdraw://shapes/schema",
    {
      description:
        "Coordinate system and JSON schema reference for all CollabDraw canvas shapes",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(SHAPES_REFERENCE, null, 2),
        },
      ],
    })
  );

  server.resource(
    "room-shapes",
    new ResourceTemplate("collabdraw://room/{roomId}/shapes", {
      list: undefined,
    }),
    {
      description: "Current shapes stored in a collaborative CollabDraw room",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const rawRoomId = variables.roomId;
      const roomId = Array.isArray(rawRoomId)
        ? (rawRoomId[0] ?? "")
        : (rawRoomId ?? "");
      const result = await listShapesTool({ roomId });
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    }
  );

  server.prompt(
    "create_diagram",
    "Guides the assistant to inspect existing canvas shapes and draw a clean, non-overlapping diagram in CollabDraw",
    {
      topic: z.string().describe("Diagram topic, flowchart, or architecture"),
      roomId: z.string().describe("Target CollabDraw room ID"),
    },
    async ({ topic, roomId }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              `Draw a clear, well-spaced diagram for "${topic}" in CollabDraw room "${roomId}".`,
              "",
              "Steps:",
              `1. Call list_shapes for roomId "${roomId}" to check existing shapes and avoid overlap.`,
              "2. Lay out nodes on a clean grid (e.g., boxes 160x70 with >= 80px spacing) on the black canvas.",
              "3. Use draw_diagram with rect/rhombus/circle/oval nodes, text labels centered inside nodes (fontSize 16-20, color 'white'), and arrow connectors between node edges.",
            ].join("\n"),
          },
        },
      ],
    })
  );

  return server;
}

const server = createMcpServer();
export default server;

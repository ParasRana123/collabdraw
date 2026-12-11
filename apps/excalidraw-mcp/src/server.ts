import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { drawShapeTool } from "./tools/drawShape.js";
import { deleteShapeTool } from "./tools/deleteShape.js";
import { listShapesTool } from "./tools/listShapes.js";
import { drawDiagramTool } from "./tools/drawDiagram.js";
import { clearCanvasTool } from "./tools/clearCanvas.js";
import { createRoomTool, getRoomTool } from "./tools/rooms.js";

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

  return server;
}

const server = createMcpServer();
export default server;

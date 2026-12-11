import test from "node:test";
import assert from "node:assert/strict";
import { drawShapeTool } from "../tools/drawShape.js";
import { listShapesTool } from "../tools/listShapes.js";
import { deleteShapeTool } from "../tools/deleteShape.js";
import { drawDiagramTool } from "../tools/drawDiagram.js";
import { clearCanvasTool } from "../tools/clearCanvas.js";
import { createRoomTool, getRoomTool } from "../tools/rooms.js";

test("drawShapeTool serializes shape JSON and waits for draw_shape ack", async () => {
  const sent: Array<{ data: Record<string, unknown>; options: unknown }> = [];
  const res = await drawShapeTool(
    {
      shape_type: "rectangle",
      params: { x: 10, y: 20, width: 120, height: 60 },
      roomId: "42",
    },
    {
      sendToBackend: async (data, options) => {
        sent.push({ data, options });
        return { id: 99 } as any;
      },
    }
  );

  assert.equal(res.success, true);
  assert.equal(res.id, 99);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]?.data.type, "draw_shape");
  assert.equal(sent[0]?.data.roomId, "42");
  assert.equal(typeof sent[0]?.data.shape, "string");
  assert.deepEqual(JSON.parse(sent[0]?.data.shape as string), {
    type: "rect",
    x: 10,
    y: 20,
    width: 120,
    height: 60,
  });
});

test("listShapesTool parses DB shape rows and handles malformed rows", async () => {
  const res = await listShapesTool(
    { roomId: "42" },
    {
      get: (async () => ({
        data: {
          shapes: [
            {
              id: 1,
              roomId: 42,
              userId: 4,
              shape: JSON.stringify({ type: "rect", x: 0, y: 0, width: 50, height: 50 }),
            },
            {
              id: 2,
              roomId: 42,
              userId: 4,
              shape: "{bad-json",
            },
          ],
        },
      })) as any,
    }
  );

  assert.equal(res.success, true);
  assert.equal(res.shapes.length, 2);
  assert.equal(res.shapes[0]?.type, "rect");
  assert.equal(res.shapes[0]?.id, 1);
  assert.equal(res.shapes[1]?.type, "unknown");
});

test("deleteShapeTool validates shapeId and sends numeric id", async () => {
  const invalid = await deleteShapeTool({ shapeId: "abc", roomId: "42" });
  assert.equal(invalid.success, false);

  let sentPayload: Record<string, unknown> | undefined;
  const ok = await deleteShapeTool(
    { shapeId: "15", roomId: "42" },
    {
      sendToBackend: async (data) => {
        sentPayload = data;
        return {} as any;
      },
    }
  );

  assert.equal(ok.success, true);
  assert.equal(ok.shapeId, 15);
  assert.deepEqual(JSON.parse(sentPayload?.shape as string), { id: 15 });
});

test("drawDiagramTool validates all shapes before sending any", async () => {
  let sendCalls = 0;
  const failed = await drawDiagramTool(
    {
      roomId: "42",
      shapes: [
        { shape_type: "rect", params: { x: 0, y: 0, width: 100, height: 50 } },
        { shape_type: "circle", params: { x: 50, y: 50, radius: 0 } },
      ],
    },
    {
      sendToBackend: async () => {
        sendCalls++;
        return { id: sendCalls } as any;
      },
    }
  );

  assert.equal(failed.success, false);
  assert.equal(sendCalls, 0);

  const succeeded = await drawDiagramTool(
    {
      roomId: "42",
      shapes: [
        { shape_type: "rect", params: { x: 0, y: 0, width: 100, height: 50 } },
        { shape_type: "text", params: { x: 10, y: 15, text: "Node" } },
      ],
    },
    {
      sendToBackend: async () => {
        sendCalls++;
        return { id: sendCalls + 100 } as any;
      },
    }
  );

  assert.equal(succeeded.success, true);
  assert.equal(succeeded.count, 2);
  assert.deepEqual(succeeded.createdIds, [101, 102]);
});

test("clearCanvasTool and room tools handle responses cleanly", async () => {
  const cleared = await clearCanvasTool(
    { roomId: "42" },
    {
      sendToBackend: async () => ({ deletedCount: 5 }) as any,
    }
  );
  assert.equal(cleared.success, true);
  assert.equal(cleared.deletedCount, 5);

  const found = await getRoomTool(
    { slug: "arch-room" },
    {
      get: (async () => ({ data: { room: { id: 7, slug: "arch-room" } } })) as any,
    }
  );
  assert.equal(found.success, true);
  assert.equal(found.room?.id, 7);

  const created = await createRoomTool(
    { name: "new-room" },
    {
      post: (async () => ({ data: { roomId: 8 } })) as any,
    }
  );
  assert.equal(created.success, true);
  assert.equal(created.roomId, 8);
});

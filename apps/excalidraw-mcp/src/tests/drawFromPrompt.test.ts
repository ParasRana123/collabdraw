import test from "node:test";
import assert from "node:assert/strict";
import {
  drawFromPromptTool,
  parsePromptToDiagramShapes,
} from "../tools/drawFromPrompt.js";

test("parsePromptToDiagramShapes handles typos and center-distance prompts", () => {
  const shapes = parsePromptToDiagramShapes(
    "draw a sqaaure of side 100 at the distance of 200 from the center",
    { width: 1200, height: 800 }
  );
  assert.equal(shapes.length, 1);
  assert.equal(shapes[0]?.shape_type, "rect");
  assert.deepEqual(shapes[0]?.params, {
    x: 750,
    y: 350,
    width: 100,
    height: 100,
  });
});

test("drawFromPromptTool dispatches shapes and clear_canvas over WebSocket sender", async () => {
  const sent: Array<Record<string, unknown>> = [];
  const drawRes = await drawFromPromptTool(
    {
      prompt: "draw a circle of radius 40 at center",
      roomId: "3",
      canvasWidth: 800,
      canvasHeight: 600,
    },
    {
      sendToBackend: async (data) => {
        sent.push(data);
        return { id: 12 } as any;
      },
    }
  );

  assert.equal(drawRes.success, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]?.type, "draw_shape");

  const clearRes = await drawFromPromptTool(
    {
      prompt: "clear canvas",
      roomId: "3",
    },
    {
      sendToBackend: async (data) => {
        sent.push(data);
        return { deletedCount: 1 } as any;
      },
    }
  );
  assert.equal(clearRes.success, true);
  assert.equal(sent[1]?.type, "clear_room");
});

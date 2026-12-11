import test from "node:test";
import assert from "node:assert/strict";
import { parseDrawPrompt } from "./promptParser.ts";

test("parses fuzzy 'draw a sqaaure of side 100 at the distance of 200 from the center'", () => {
  const res = parseDrawPrompt(
    "draw a sqaaure of side 100 at the distance of 200 from the center",
    { width: 1200, height: 800 }
  );

  assert.equal(res.success, true);
  if (res.success && res.action === "draw") {
    assert.equal(res.shapes.length, 1);
    const shape = res.shapes[0];
    assert.equal(shape.type, "rect");
    if (shape.type === "rect") {
      assert.equal(shape.width, 100);
      assert.equal(shape.height, 100);
      const shapeCenterX = shape.x + shape.width / 2;
      const shapeCenterY = shape.y + shape.height / 2;
      const dist = Math.hypot(shapeCenterX - 600, shapeCenterY - 400);
      assert.equal(dist, 200);
    }
  }
});

test("parses directional center offsets, multi-shape prompts, templates, and clear", () => {
  const circleLeft = parseDrawPrompt(
    "draw a circle of radius 50 150px left of center",
    { width: 1000, height: 600 }
  );
  assert.equal(circleLeft.success, true);
  if (circleLeft.success && circleLeft.action === "draw") {
    assert.deepEqual(circleLeft.shapes[0], {
      type: "circle",
      x: 350,
      y: 300,
      radius: 50,
    });
  }

  const multi = parseDrawPrompt(
    'draw a rectangle 120x60 at (200, 150) and write "Hello" at (200, 150)'
  );
  assert.equal(multi.success, true);
  if (multi.success && multi.action === "draw") {
    assert.equal(multi.shapes.length, 2);
    assert.equal(multi.shapes[0]?.type, "rect");
    assert.equal(multi.shapes[1]?.type, "text");
  }

  const flowchart = parseDrawPrompt("draw a flowchart");
  assert.equal(flowchart.success, true);
  if (flowchart.success && flowchart.action === "draw") {
    assert.ok(flowchart.shapes.length >= 6);
  }

  const clear = parseDrawPrompt("clear canvas");
  assert.equal(clear.success, true);
  if (clear.success) {
    assert.equal(clear.action, "clear");
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAndValidateShape } from "../schemas/shapes.js";

test("normalizes and validates all supported CollabDraw shapes", () => {
  const rect = normalizeAndValidateShape("rect", {
    x: 10,
    y: 20,
    width: 100,
    height: 50,
  });
  assert.equal(rect.success, true);
  if (rect.success) {
    assert.deepEqual(rect.shape, {
      type: "rect",
      x: 10,
      y: 20,
      width: 100,
      height: 50,
    });
  }

  const circle = normalizeAndValidateShape("circle", {
    x: 50,
    y: 50,
    radius: 25,
  });
  assert.equal(circle.success, true);

  const arrow = normalizeAndValidateShape("arrow", {
    x: 0,
    y: 0,
    x2: 120,
    y2: 80,
  });
  assert.equal(arrow.success, true);
  if (arrow.success) {
    assert.deepEqual(arrow.shape, {
      type: "arrow",
      x: 0,
      y: 0,
      x1: 120,
      y1: 80,
      headlen: 10,
    });
  }

  const text = normalizeAndValidateShape("text", {
    x: 40,
    y: 60,
    text: "Service A",
  });
  assert.equal(text.success, true);
  if (text.success) {
    assert.deepEqual(text.shape, {
      type: "text",
      x: 40,
      y: 60,
      text: "Service A",
      fontSize: 20,
      color: "white",
    });
  }

  const rhombus = normalizeAndValidateShape("diamond", {
    x: 100,
    y: 100,
    width: 80,
    height: 60,
  });
  assert.equal(rhombus.success, true);
  if (rhombus.success) {
    assert.deepEqual(rhombus.shape, {
      type: "rhombus",
      x1: 100,
      y1: 100,
      x2: 180,
      y2: 160,
    });
  }
});

test("rejects unsupported shape types and invalid parameters", () => {
  const badType = normalizeAndValidateShape("hexagon", { x: 0, y: 0 });
  assert.equal(badType.success, false);

  const badRadius = normalizeAndValidateShape("circle", {
    x: 10,
    y: 10,
    radius: -5,
  });
  assert.equal(badRadius.success, false);

  const zeroOval = normalizeAndValidateShape("ellipse", {
    x: 10,
    y: 10,
    width: 100,
    height: 0,
  });
  assert.equal(zeroOval.success, false);

  const emptyText = normalizeAndValidateShape("text", {
    x: 10,
    y: 10,
    text: "",
  });
  assert.equal(emptyText.success, false);
});

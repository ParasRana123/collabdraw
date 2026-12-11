import { z } from "zod";

export const SHAPE_TYPES = [
  "rect",
  "circle",
  "line",
  "arrow",
  "oval",
  "text",
  "rhombus",
] as const;

export type ShapeType = (typeof SHAPE_TYPES)[number];

const SHAPE_ALIASES: Record<string, ShapeType> = {
  rect: "rect",
  rectangle: "rect",
  box: "rect",
  circle: "circle",
  line: "line",
  arrow: "arrow",
  oval: "oval",
  ellipse: "oval",
  text: "text",
  label: "text",
  rhombus: "rhombus",
  diamond: "rhombus",
};

export const RectShapeSchema = z.object({
  type: z.literal("rect"),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().refine((v) => v !== 0, "width cannot be 0"),
  height: z.number().finite().refine((v) => v !== 0, "height cannot be 0"),
});

export const CircleShapeSchema = z.object({
  type: z.literal("circle"),
  x: z.number().finite(),
  y: z.number().finite(),
  radius: z.number().finite().positive("radius must be positive"),
});

export const LineShapeSchema = z.object({
  type: z.literal("line"),
  x: z.number().finite(),
  y: z.number().finite(),
  x1: z.number().finite(),
  y1: z.number().finite(),
});

export const ArrowShapeSchema = z.object({
  type: z.literal("arrow"),
  x: z.number().finite(),
  y: z.number().finite(),
  x1: z.number().finite(),
  y1: z.number().finite(),
  headlen: z.number().finite().positive().default(10),
});

export const OvalShapeSchema = z.object({
  type: z.literal("oval"),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().refine((v) => v !== 0, "width cannot be 0"),
  height: z.number().finite().refine((v) => v !== 0, "height cannot be 0"),
});

export const TextShapeSchema = z.object({
  type: z.literal("text"),
  x: z.number().finite(),
  y: z.number().finite(),
  text: z.string().min(1, "text cannot be empty"),
  fontSize: z.number().finite().positive().default(20),
  color: z.string().min(1).default("white"),
});

export const RhombusShapeSchema = z.object({
  type: z.literal("rhombus"),
  x1: z.number().finite(),
  y1: z.number().finite(),
  x2: z.number().finite(),
  y2: z.number().finite(),
});

export const CanvasShapeSchema = z.discriminatedUnion("type", [
  RectShapeSchema,
  CircleShapeSchema,
  LineShapeSchema,
  ArrowShapeSchema,
  OvalShapeSchema,
  TextShapeSchema,
  RhombusShapeSchema,
]);

export type CanvasShape = z.infer<typeof CanvasShapeSchema>;

export interface StoredShape {
  id: number;
  roomId: number;
  userId: number;
  type: string;
  [key: string]: unknown;
}

export function resolveShapeType(rawType: string): ShapeType | null {
  const key = rawType.trim().toLowerCase();
  return SHAPE_ALIASES[key] ?? null;
}

/**
 * Normalizes shape parameters from flexible tool inputs into the exact schema
 * expected by CollabDraw's HTML5 Canvas renderer (`Game.ts`).
 */
export function normalizeAndValidateShape(
  rawType: string,
  params: Record<string, unknown>
):
  | { success: true; shape: CanvasShape }
  | { success: false; message: string } {
  const resolvedType = resolveShapeType(rawType);
  if (!resolvedType) {
    return {
      success: false,
      message: `Unsupported shape_type '${rawType}'. Supported types: ${SHAPE_TYPES.join(", ")}`,
    };
  }

  const normalized: Record<string, unknown> = { ...params, type: resolvedType };

  if (resolvedType === "line" || resolvedType === "arrow") {
    // Support both { x, y, x1, y1 } (Game.ts native) and { x1, y1, x2, y2 } / { x, y, x2, y2 }
    if (
      normalized.x === undefined &&
      normalized.y === undefined &&
      normalized.x1 !== undefined &&
      normalized.y1 !== undefined &&
      normalized.x2 !== undefined &&
      normalized.y2 !== undefined
    ) {
      normalized.x = normalized.x1;
      normalized.y = normalized.y1;
      normalized.x1 = normalized.x2;
      normalized.y1 = normalized.y2;
    } else if (
      normalized.x1 === undefined &&
      normalized.y1 === undefined &&
      normalized.x2 !== undefined &&
      normalized.y2 !== undefined
    ) {
      normalized.x1 = normalized.x2;
      normalized.y1 = normalized.y2;
    }
  }

  if (resolvedType === "rhombus") {
    // Support both { x1, y1, x2, y2 } (Game.ts native) and { x, y, width, height }
    if (
      normalized.x1 === undefined &&
      normalized.y1 === undefined &&
      typeof normalized.x === "number" &&
      typeof normalized.y === "number" &&
      typeof normalized.width === "number" &&
      typeof normalized.height === "number"
    ) {
      normalized.x1 = normalized.x;
      normalized.y1 = normalized.y;
      normalized.x2 = normalized.x + normalized.width;
      normalized.y2 = normalized.y + normalized.height;
    }
  }

  const parsed = CanvasShapeSchema.safeParse(normalized);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "shape"}: ${issue.message}`)
      .join("; ");
    return {
      success: false,
      message: `Invalid parameters for '${resolvedType}': ${issues}`,
    };
  }

  return { success: true, shape: parsed.data };
}

export const SHAPES_REFERENCE = {
  canvasBackground: "black",
  defaultStrokeColor: "white",
  coordinateSystem: "Origin (0, 0) is top-left; +x goes right, +y goes down.",
  shapes: {
    rect: {
      required: ["x", "y", "width", "height"],
      example: { shape_type: "rect", params: { x: 100, y: 100, width: 180, height: 80 } },
    },
    circle: {
      required: ["x", "y", "radius"],
      note: "(x, y) is the center of the circle.",
      example: { shape_type: "circle", params: { x: 300, y: 200, radius: 50 } },
    },
    oval: {
      required: ["x", "y", "width", "height"],
      note: "(x, y) is the center of the ellipse; width and height are full diameters.",
      example: { shape_type: "oval", params: { x: 300, y: 200, width: 160, height: 90 } },
    },
    line: {
      required: ["x", "y", "x1", "y1"],
      note: "Line from (x, y) to (x1, y1). Also accepts (x, y, x2, y2).",
      example: { shape_type: "line", params: { x: 100, y: 100, x1: 280, y1: 100 } },
    },
    arrow: {
      required: ["x", "y", "x1", "y1"],
      optional: ["headlen (default 10)"],
      note: "Arrow pointing from (x, y) to (x1, y1). Also accepts (x, y, x2, y2).",
      example: { shape_type: "arrow", params: { x: 280, y: 140, x1: 360, y1: 140, headlen: 10 } },
    },
    text: {
      required: ["x", "y", "text"],
      optional: ["fontSize (default 20)", "color (default 'white')"],
      note: "(x, y) is top-left of the text bounding box.",
      example: { shape_type: "text", params: { x: 120, y: 130, text: "API Gateway", fontSize: 18, color: "white" } },
    },
    rhombus: {
      required: ["x1", "y1", "x2", "y2"],
      note: "Diamond inscribed in bounding box (x1, y1) to (x2, y2). Also accepts (x, y, width, height).",
      example: { shape_type: "rhombus", params: { x1: 360, y1: 100, x2: 480, y2: 200 } },
    },
  },
};

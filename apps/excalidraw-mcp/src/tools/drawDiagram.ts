import {
  CanvasShape,
  normalizeAndValidateShape,
} from "../schemas/shapes.js";
import { sendToBackend } from "../mcp/utils/websoketClient.js";

export interface DiagramShapeInput {
  shape_type: string;
  params: Record<string, unknown>;
}

export interface DrawDiagramInput {
  roomId: string;
  shapes: DiagramShapeInput[];
}

export interface DrawDiagramResult {
  success: boolean;
  message: string;
  count: number;
  createdIds: number[];
  shapes: CanvasShape[];
}

export async function drawDiagramTool(
  { roomId, shapes }: DrawDiagramInput,
  deps: { sendToBackend: typeof sendToBackend } = { sendToBackend }
): Promise<DrawDiagramResult> {
  const normalizedRoomId = String(roomId ?? "").trim();
  if (!normalizedRoomId) {
    return {
      success: false,
      message: "Missing required parameter: roomId",
      count: 0,
      createdIds: [],
      shapes: [],
    };
  }

  if (!Array.isArray(shapes) || shapes.length === 0) {
    return {
      success: false,
      message: "shapes must be a non-empty array",
      count: 0,
      createdIds: [],
      shapes: [],
    };
  }

  // Validate every shape upfront before sending anything to the canvas.
  const validatedShapes: CanvasShape[] = [];
  for (let i = 0; i < shapes.length; i++) {
    const item = shapes[i];
    const check = normalizeAndValidateShape(
      item?.shape_type ?? "",
      item?.params ?? {}
    );
    if (!check.success) {
      return {
        success: false,
        message: `Shape at index ${i} failed validation: ${check.message}`,
        count: 0,
        createdIds: [],
        shapes: [],
      };
    }
    validatedShapes.push(check.shape);
  }

  const createdIds: number[] = [];
  try {
    for (const shape of validatedShapes) {
      const ack = await deps.sendToBackend<{ id?: number }>(
        {
          type: "draw_shape",
          shape: JSON.stringify(shape),
          roomId: normalizedRoomId,
        },
        {
          roomId: normalizedRoomId,
          waitForEvent: "draw_shape",
        }
      );
      if (typeof ack?.id === "number") {
        createdIds.push(ack.id);
      }
    }

    return {
      success: true,
      count: validatedShapes.length,
      createdIds,
      shapes: validatedShapes,
      message: `Drew ${validatedShapes.length} shape(s) in room '${normalizedRoomId}'`,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      count: createdIds.length,
      createdIds,
      shapes: validatedShapes.slice(0, createdIds.length),
      message: `Failed after drawing ${createdIds.length}/${validatedShapes.length} shapes: ${message}`,
    };
  }
}

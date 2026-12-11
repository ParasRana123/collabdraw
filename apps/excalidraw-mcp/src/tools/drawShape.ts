import {
  CanvasShape,
  normalizeAndValidateShape,
} from "../schemas/shapes.js";
import { sendToBackend } from "../mcp/utils/websoketClient.js";

export interface DrawShapeInput {
  shape_type: string;
  params: Record<string, unknown>;
  roomId: string;
}

export interface DrawShapeResult {
  success: boolean;
  message: string;
  id?: number;
  shape?: CanvasShape;
}

export async function drawShapeTool(
  { shape_type, params, roomId }: DrawShapeInput,
  deps: { sendToBackend: typeof sendToBackend } = { sendToBackend }
): Promise<DrawShapeResult> {
  if (!shape_type || !roomId) {
    return {
      success: false,
      message: "Missing required parameters: shape_type or roomId",
    };
  }

  const validation = normalizeAndValidateShape(shape_type, params ?? {});
  if (!validation.success) {
    return {
      success: false,
      message: validation.message,
    };
  }

  const normalizedRoomId = String(roomId).trim();

  try {
    const ack = await deps.sendToBackend<{ id?: number }>(
      {
        type: "draw_shape",
        shape: JSON.stringify(validation.shape),
        roomId: normalizedRoomId,
      },
      {
        roomId: normalizedRoomId,
        waitForEvent: "draw_shape",
      }
    );

    const idSuffix = ack?.id !== undefined ? ` (ID: ${ack.id})` : "";
    return {
      success: true,
      id: ack?.id,
      shape: validation.shape,
      message: `Shape '${validation.shape.type}' drawn in room '${normalizedRoomId}'${idSuffix}`,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      message: `Error sending shape to backend: ${message}`,
    };
  }
}

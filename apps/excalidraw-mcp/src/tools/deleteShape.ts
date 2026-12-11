import { sendToBackend } from "../mcp/utils/websoketClient.js";

export interface DeleteShapeInput {
  shapeId: number | string;
  roomId: string;
}

export interface DeleteShapeResult {
  success: boolean;
  shapeId?: number;
  message: string;
}

export async function deleteShapeTool(
  { shapeId, roomId }: DeleteShapeInput,
  deps: { sendToBackend: typeof sendToBackend } = { sendToBackend }
): Promise<DeleteShapeResult> {
  const normalizedRoomId = String(roomId ?? "").trim();
  const numericShapeId =
    typeof shapeId === "number" ? shapeId : Number(String(shapeId).trim());

  if (!normalizedRoomId) {
    return {
      success: false,
      message: "Missing required parameter: roomId",
    };
  }

  if (!Number.isInteger(numericShapeId) || numericShapeId <= 0) {
    return {
      success: false,
      message: `Invalid shapeId '${shapeId}'. Expected a positive integer ID.`,
    };
  }

  try {
    await deps.sendToBackend(
      {
        type: "delete_shape",
        shape: JSON.stringify({ id: numericShapeId }),
        roomId: normalizedRoomId,
      },
      {
        roomId: normalizedRoomId,
        waitForEvent: "delete_shape",
      }
    );

    return {
      success: true,
      shapeId: numericShapeId,
      message: `Shape ${numericShapeId} deleted from room '${normalizedRoomId}'`,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      message: `Failed to delete shape ${numericShapeId}: ${message}`,
    };
  }
}

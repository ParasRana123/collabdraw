import { sendToBackend } from "../mcp/utils/websoketClient.js";

export interface ClearCanvasInput {
  roomId: string;
}

export interface ClearCanvasResult {
  success: boolean;
  deletedCount?: number;
  message: string;
}

export async function clearCanvasTool(
  { roomId }: ClearCanvasInput,
  deps: { sendToBackend: typeof sendToBackend } = { sendToBackend }
): Promise<ClearCanvasResult> {
  const normalizedRoomId = String(roomId ?? "").trim();
  if (!normalizedRoomId) {
    return {
      success: false,
      message: "Missing required parameter: roomId",
    };
  }

  try {
    const ack = await deps.sendToBackend<{ deletedCount?: number }>(
      {
        type: "clear_room",
        roomId: normalizedRoomId,
      },
      {
        roomId: normalizedRoomId,
        waitForEvent: "clear_room",
      }
    );

    const count = ack?.deletedCount ?? 0;
    return {
      success: true,
      deletedCount: count,
      message: `Cleared room '${normalizedRoomId}' (${count} shape(s) removed)`,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      message: `Failed to clear room '${normalizedRoomId}': ${message}`,
    };
  }
}

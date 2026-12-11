import { StoredShape } from "../schemas/shapes.js";
import { apiClient, formatApiError } from "../mcp/utils/apiClient.js";

export interface ListShapesInput {
  roomId: string;
}

export interface ListShapesResult {
  success: boolean;
  shapes: StoredShape[];
  message?: string;
}

export async function listShapesTool(
  { roomId }: ListShapesInput,
  deps: { get: typeof apiClient.get } = { get: apiClient.get.bind(apiClient) }
): Promise<ListShapesResult> {
  const normalizedRoomId = String(roomId ?? "").trim();
  if (!normalizedRoomId) {
    return {
      success: false,
      shapes: [],
      message: "Missing required parameter: roomId",
    };
  }

  try {
    const res = await deps.get(`/chat/${encodeURIComponent(normalizedRoomId)}`);
    const rawRows = res.data?.shapes;

    if (!Array.isArray(rawRows)) {
      return {
        success: true,
        shapes: [],
      };
    }

    const shapes: StoredShape[] = [];
    for (const row of rawRows) {
      let parsed: Record<string, unknown> = {};
      if (typeof row.shape === "string") {
        try {
          parsed = JSON.parse(row.shape);
        } catch {
          parsed = { type: "unknown", raw: row.shape };
        }
      } else if (row.shape && typeof row.shape === "object") {
        parsed = row.shape as Record<string, unknown>;
      }

      shapes.push({
        ...parsed,
        id: row.id,
        roomId: row.roomId,
        userId: row.userId,
        type: typeof parsed.type === "string" ? parsed.type : "unknown",
      });
    }

    return {
      success: true,
      shapes,
    };
  } catch (error: unknown) {
    return {
      success: false,
      shapes: [],
      message: formatApiError(error),
    };
  }
}

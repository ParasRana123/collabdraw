import { apiClient, formatApiError } from "../mcp/utils/apiClient.js";

export interface RoomRecord {
  id: number;
  slug: string;
  createdAt?: string;
  adminId?: number;
}

export async function getRoomTool(
  { slug }: { slug: string },
  deps: { get: typeof apiClient.get } = { get: apiClient.get.bind(apiClient) }
): Promise<{ success: boolean; room?: RoomRecord; message: string }> {
  const normalizedSlug = String(slug ?? "").trim();
  if (!normalizedSlug) {
    return {
      success: false,
      message: "Missing required parameter: slug",
    };
  }

  try {
    const res = await deps.get(`/room/${encodeURIComponent(normalizedSlug)}`);
    const room = res.data?.room as RoomRecord | null | undefined;
    if (!room) {
      return {
        success: false,
        message: `Room '${normalizedSlug}' not found`,
      };
    }

    return {
      success: true,
      room,
      message: `Found room '${room.slug}' with ID ${room.id}`,
    };
  } catch (error: unknown) {
    return {
      success: false,
      message: `Failed to fetch room '${normalizedSlug}': ${formatApiError(error)}`,
    };
  }
}

export async function createRoomTool(
  { name }: { name: string },
  deps: { post: typeof apiClient.post } = { post: apiClient.post.bind(apiClient) }
): Promise<{ success: boolean; roomId?: number; slug?: string; message: string }> {
  const normalizedName = String(name ?? "").trim();
  if (normalizedName.length < 3 || normalizedName.length > 20) {
    return {
      success: false,
      message: "Room name must be between 3 and 20 characters",
    };
  }

  try {
    const res = await deps.post("/room", { name: normalizedName });
    const roomId = res.data?.roomId as number | undefined;
    if (typeof roomId !== "number") {
      return {
        success: false,
        message: res.data?.message || "Unexpected response when creating room",
      };
    }

    return {
      success: true,
      roomId,
      slug: normalizedName,
      message: `Created room '${normalizedName}' with ID ${roomId}`,
    };
  } catch (error: unknown) {
    return {
      success: false,
      message: `Failed to create room '${normalizedName}': ${formatApiError(error)}`,
    };
  }
}

import { prismaClient } from "@repo/db/client";

async function ensureRoomExists(roomId: number, adminId: number) {
  const existingRoom = await prismaClient.room.findUnique({
    where: { id: roomId },
  });
  if (existingRoom) {
    return;
  }

  try {
    await prismaClient.room.create({
      data: {
        id: roomId,
        slug: `room-${roomId}`,
        adminId,
      },
    });

    await prismaClient.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"Room"', 'id'), COALESCE((SELECT MAX(id) FROM "Room"), 1))`
    );
  } catch (error: any) {
    // Ignore unique constraint error if another concurrent request created the room.
    if (error?.code !== "P2002") {
      throw error;
    }
  }
}

export default async function createShape(
  shape: unknown,
  room_id: string,
  user_id: number
) {
  const roomId = parseInt(room_id, 10);
  if (Number.isNaN(roomId) || roomId <= 0) {
    throw new Error(`Invalid roomId: ${room_id}`);
  }

  await ensureRoomExists(roomId, user_id);

  const serializedShape =
    typeof shape === "string" ? shape : JSON.stringify(shape);

  const res = await prismaClient.shape.create({
    data: {
      shape: serializedShape,
      roomId,
      userId: user_id,
    },
  });
  return res;
}

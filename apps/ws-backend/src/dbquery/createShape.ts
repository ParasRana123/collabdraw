import { prismaClient } from "@repo/db/client";

export default async function createShape(
  shape: unknown,
  room_id: string,
  user_id: number
) {
  const roomId = parseInt(room_id, 10);
  if (Number.isNaN(roomId)) {
    throw new Error(`Invalid roomId: ${room_id}`);
  }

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

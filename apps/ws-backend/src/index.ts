import WebSocket, { WebSocketServer } from "ws";
import createShape from "./dbquery/createShape.js";
import deleteShape from "./dbquery/deleteShape.js";
import { prismaClient } from "@repo/db/client";
import findUser from "./utils/findUser.js";
import verifyToken from "./utils/verfifyToken.js";

const PORT = parseInt(process.env.WS_PORT || "8080", 10);
const wss = new WebSocketServer({ port: PORT });

interface User {
  ws: WebSocket;
  room_id: string[];
  userId: number;
}

const users: User[] = [];

function broadcastToRoom(roomId: string, payload: unknown) {
  const serialized = JSON.stringify(payload);
  users.forEach((member) => {
    if (
      member.room_id.includes(roomId) &&
      member.ws.readyState === WebSocket.OPEN
    ) {
      member.ws.send(serialized);
    }
  });
}

function sendError(ws: WebSocket, message: string, requestId?: string) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(
      JSON.stringify({
        type: "error",
        message,
        ...(requestId ? { requestId } : {}),
      })
    );
  }
}

wss.on("connection", function connection(ws, request) {
  const url = request.url;
  if (!url) {
    ws.close();
    return;
  }
  const queryParams = new URLSearchParams(url.split("?")[1]);
  const token = queryParams.get("token") || "";
  const userId = verifyToken(token);
  console.log("Verified userId:", userId);

  if (userId == null) {
    ws.close();
    return;
  }

  const parsedUserId =
    typeof userId === "number" ? userId : parseInt(String(userId), 10);
  if (Number.isNaN(parsedUserId)) {
    ws.close();
    return;
  }

  users.push({
    ws,
    userId: parsedUserId,
    room_id: [],
  });

  ws.on("close", () => {
    const index = users.findIndex((u) => u.ws === ws);
    if (index !== -1) {
      users.splice(index, 1);
    }
  });

  ws.on("message", async function message(data) {
    let parsedData: any;
    try {
      parsedData = JSON.parse(data.toString());
    } catch {
      sendError(ws, "Invalid JSON payload");
      return;
    }

    const user = findUser(users, ws);
    if (!user) {
      sendError(ws, "Unauthenticated connection", parsedData?.requestId);
      return;
    }

    const requestId =
      typeof parsedData.requestId === "string"
        ? parsedData.requestId
        : undefined;

    if (parsedData.type === "join_room") {
      const roomId =
        parsedData.roomId != null ? String(parsedData.roomId) : "";
      if (roomId && !user.room_id.includes(roomId)) {
        user.room_id.push(roomId);
      }
      if (requestId) {
        ws.send(JSON.stringify({ type: "joined_room", roomId, requestId }));
      }
      return;
    }

    if (parsedData.type === "leave_room") {
      const roomId = String(parsedData.roomId ?? parsedData.room ?? "");
      user.room_id = user.room_id.filter((x) => x !== roomId);
      return;
    }

    if (parsedData.type === "stream_shape") {
      const roomId = String(parsedData.roomId ?? "");
      if (!roomId) return;
      broadcastToRoom(roomId, {
        type: "stream_shape",
        shape: parsedData.shape,
        roomId,
      });
      return;
    }

    if (parsedData.type === "draw_shape") {
      const roomId = String(parsedData.roomId ?? "");
      if (!roomId || !parsedData.shape) {
        sendError(ws, "Missing roomId or shape", requestId);
        return;
      }

      const normalizedShape =
        typeof parsedData.shape === "string"
          ? parsedData.shape
          : JSON.stringify(parsedData.shape);

      try {
        const res = await createShape(normalizedShape, roomId, user.userId);
        broadcastToRoom(roomId, {
          type: "draw_shape",
          shape: normalizedShape,
          roomId,
          id: res.id,
          ...(requestId ? { requestId } : {}),
        });
      } catch (error: any) {
        console.error("Failed to create shape:", error);
        sendError(
          ws,
          error?.message || "Failed to persist shape",
          requestId
        );
      }
      return;
    }

    if (parsedData.type === "delete_shape") {
      const roomId = String(parsedData.roomId ?? "");
      if (!user.room_id.includes(roomId)) {
        sendError(ws, `User is not in room ${roomId}`, requestId);
        return;
      }

      let rawShape: any = parsedData.shape;
      if (typeof rawShape === "string") {
        try {
          rawShape = JSON.parse(rawShape);
        } catch {
          sendError(ws, "Invalid shape payload for delete_shape", requestId);
          return;
        }
      }

      const shapeId = Number(rawShape?.id ?? parsedData.shapeId);
      const numericRoomId = parseInt(roomId, 10);
      if (!Number.isInteger(shapeId) || Number.isNaN(numericRoomId)) {
        sendError(ws, "Invalid shapeId or roomId", requestId);
        return;
      }

      try {
        const shapeToDelete = await prismaClient.shape.findFirst({
          where: {
            id: shapeId,
            roomId: numericRoomId,
          },
        });

        if (!shapeToDelete) {
          sendError(
            ws,
            `Shape ${shapeId} not found in room ${roomId}`,
            requestId
          );
          return;
        }

        await deleteShape(shapeToDelete.id);
        broadcastToRoom(roomId, {
          type: "delete_shape",
          id: shapeId,
          roomId,
          room_id: roomId,
          ...(requestId ? { requestId } : {}),
        });
      } catch (error: any) {
        console.error("Failed to delete shape:", error);
        sendError(
          ws,
          error?.message || "Failed to delete shape",
          requestId
        );
      }
      return;
    }

    if (parsedData.type === "clear_room") {
      const roomId = String(parsedData.roomId ?? "");
      const numericRoomId = parseInt(roomId, 10);
      if (!roomId || Number.isNaN(numericRoomId)) {
        sendError(ws, "Invalid roomId", requestId);
        return;
      }
      if (!user.room_id.includes(roomId)) {
        sendError(ws, `User is not in room ${roomId}`, requestId);
        return;
      }

      try {
        const result = await prismaClient.shape.deleteMany({
          where: { roomId: numericRoomId },
        });
        broadcastToRoom(roomId, {
          type: "clear_room",
          roomId,
          deletedCount: result.count,
          ...(requestId ? { requestId } : {}),
        });
      } catch (error: any) {
        console.error("Failed to clear room:", error);
        sendError(ws, error?.message || "Failed to clear room", requestId);
      }
    }
  });
});

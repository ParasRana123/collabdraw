import test from "node:test";
import assert from "node:assert/strict";
import { WebSocketServer } from "ws";
import type { AddressInfo } from "node:net";

test("websocketClient connects, joins room, handles draw ack and backend errors", async () => {
  const wss = new WebSocketServer({ port: 0 });
  await new Promise<void>((resolve) => wss.once("listening", resolve));
  const { port } = wss.address() as AddressInfo;

  process.env.WS_URL = `ws://127.0.0.1:${port}`;
  process.env.JWT_TOKEN = "test-token";

  const joinedRooms: string[] = [];
  wss.on("connection", (socket) => {
    socket.on("message", (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === "join_room") {
        joinedRooms.push(String(msg.roomId));
        return;
      }
      if (msg.type === "draw_shape") {
        socket.send(
          JSON.stringify({
            type: "draw_shape",
            roomId: msg.roomId,
            shape: msg.shape,
            id: 501,
            requestId: msg.requestId,
          })
        );
        return;
      }
      if (msg.type === "delete_shape") {
        socket.send(
          JSON.stringify({
            type: "error",
            message: "Shape not found",
            requestId: msg.requestId,
          })
        );
      }
    });
  });

  const { sendToBackend, disconnectBackend } = await import(
    "../mcp/utils/websoketClient.js"
  );

  try {
    const ack = await sendToBackend<{ id: number }>(
      {
        type: "draw_shape",
        roomId: "12",
        shape: JSON.stringify({ type: "rect", x: 0, y: 0, width: 10, height: 10 }),
      },
      { roomId: "12", waitForEvent: "draw_shape" }
    );

    assert.equal(ack?.id, 501);
    assert.deepEqual(joinedRooms, ["12"]);

    await assert.rejects(
      () =>
        sendToBackend(
          {
            type: "delete_shape",
            roomId: "12",
            shape: JSON.stringify({ id: 999 }),
          },
          { roomId: "12", waitForEvent: "delete_shape" }
        ),
      /Shape not found/
    );
  } finally {
    disconnectBackend();
    await new Promise<void>((resolve) => wss.close(() => resolve()));
  }
});

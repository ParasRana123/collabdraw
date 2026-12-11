import { randomUUID } from "node:crypto";
import WebSocket from "ws";
import {
  BACKEND_WS_URL,
  JWT_TOKEN,
  REQUEST_TIMEOUT_MS,
} from "../../config/env.js";

interface PendingRequest {
  expectedType: string;
  resolve: (payload: any) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

let ws: WebSocket | null = null;
let connectPromise: Promise<WebSocket> | null = null;
let reconnectTimer: NodeJS.Timeout | null = null;
let isShuttingDown = false;
const joinedRooms = new Set<string>();
const pendingRequests = new Map<string, PendingRequest>();

function clearPending(reason: string) {
  for (const [id, pending] of pendingRequests.entries()) {
    clearTimeout(pending.timer);
    pending.reject(new Error(reason));
    pendingRequests.delete(id);
  }
}

export function connectToBackend(): Promise<WebSocket> {
  if (ws && ws.readyState === WebSocket.OPEN) {
    return Promise.resolve(ws);
  }

  if (connectPromise) {
    return connectPromise;
  }

  isShuttingDown = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  connectPromise = new Promise<WebSocket>((resolve, reject) => {
    const socketUrl = `${BACKEND_WS_URL}?token=${encodeURIComponent(JWT_TOKEN)}`;
    const socket = new WebSocket(socketUrl);
    let settled = false;

    const connectTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        connectPromise = null;
        socket.terminate();
        reject(
          new Error(
            `Timed out connecting to WebSocket backend at ${BACKEND_WS_URL}`
          )
        );
      }
    }, REQUEST_TIMEOUT_MS);

    socket.on("open", () => {
      clearTimeout(connectTimer);
      ws = socket;
      connectPromise = null;
      if (!settled) {
        settled = true;
        resolve(socket);
      }
    });

    socket.on("message", (raw) => {
      let msg: any;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const requestId =
        typeof msg?.requestId === "string" ? msg.requestId : undefined;
      if (!requestId) return;

      const pending = pendingRequests.get(requestId);
      if (!pending) return;

      if (msg.type === "error") {
        clearTimeout(pending.timer);
        pendingRequests.delete(requestId);
        pending.reject(new Error(msg.message || "Backend error"));
      } else if (msg.type === pending.expectedType) {
        clearTimeout(pending.timer);
        pendingRequests.delete(requestId);
        pending.resolve(msg);
      }
    });

    socket.on("error", (err) => {
      clearTimeout(connectTimer);
      if (!settled) {
        settled = true;
        connectPromise = null;
        reject(
          new Error(
            `WebSocket error (${BACKEND_WS_URL}): ${err.message || "connection failed"}`
          )
        );
      }
    });

    socket.on("close", () => {
      clearTimeout(connectTimer);
      if (ws === socket) {
        ws = null;
      }
      joinedRooms.clear();
      clearPending("WebSocket connection closed");

      if (!settled) {
        settled = true;
        connectPromise = null;
        reject(new Error("WebSocket closed before opening"));
      }

      if (!isShuttingDown && !reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          connectToBackend().catch(() => {
            // Reconnect attempts are best-effort; callers will await next connection.
          });
        }, 2000);
        reconnectTimer.unref();
      }
    });
  });

  return connectPromise;
}

export async function ensureJoinedRoom(roomId: string): Promise<void> {
  const normalizedRoomId = String(roomId);
  const socket = await connectToBackend();
  if (joinedRooms.has(normalizedRoomId)) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    socket.send(
      JSON.stringify({
        type: "join_room",
        roomId: normalizedRoomId,
      }),
      (err) => {
        if (err) {
          reject(err);
          return;
        }
        joinedRooms.add(normalizedRoomId);
        resolve();
      }
    );
  });
}

export interface SendOptions {
  roomId?: string;
  waitForEvent?: string;
}

export async function sendToBackend<T = any>(
  data: Record<string, unknown>,
  options: SendOptions = {}
): Promise<T | undefined> {
  const socket = await connectToBackend();

  if (options.roomId) {
    await ensureJoinedRoom(options.roomId);
  }

  const requestId = randomUUID();
  const payload = JSON.stringify({ ...data, requestId });

  if (!options.waitForEvent) {
    await new Promise<void>((resolve, reject) => {
      socket.send(payload, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    return undefined;
  }

  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingRequests.delete(requestId);
      reject(
        new Error(
          `Timed out waiting for '${options.waitForEvent}' acknowledgement from backend`
        )
      );
    }, REQUEST_TIMEOUT_MS);

    pendingRequests.set(requestId, {
      expectedType: options.waitForEvent!,
      resolve,
      reject,
      timer,
    });

    socket.send(payload, (err) => {
      if (err) {
        clearTimeout(timer);
        pendingRequests.delete(requestId);
        reject(err);
      }
    });
  });
}

export function disconnectBackend(): void {
  isShuttingDown = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  clearPending("Backend client shutting down");
  joinedRooms.clear();
  connectPromise = null;
  if (ws) {
    ws.close();
    ws = null;
  }
}

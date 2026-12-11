"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WS_URL } from "@/config";
import { Canvas } from "./Canvas";
import { CanvasLoader } from "./CanvasLoader";
import { PromptBar } from "./PromptBar";
import { ThemeToggle } from "./ThemeToggle";

const TOOL_BUTTONS = [
  { id: "rect", label: "▭", title: "Rectangle" },
  { id: "circle", label: "○", title: "Circle" },
  { id: "line", label: "╱", title: "Line" },
  { id: "arrow", label: "→", title: "Arrow" },
  { id: "oval", label: "⬭", title: "Oval" },
  { id: "text", label: "T", title: "Text" },
  { id: "doodle", label: "✎", title: "Draw" },
  { id: "rhombus", label: "◇", title: "Diamond" },
] as const;

export function RoomCanvas({ roomId }: { roomId: string }) {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [shape, setShape] = useState("null");
  const [shapesLoaded, setShapesLoaded] = useState(false);

  useEffect(() => {
    setShapesLoaded(false);
    const ws = new WebSocket(
      `${WS_URL}?token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjQsImlhdCI6MTc2MjAyMTMwNH0.-lKfeHPLxYPy2NpRLr2Wz0f6uak9qKhmYUYAwn7gLD8`
    );

    ws.onopen = () => {
      setSocket(ws);
      ws.send(
        JSON.stringify({
          type: "join_room",
          roomId,
        })
      );
    };

    ws.onclose = () => {
      setSocket((prev) => (prev === ws ? null : prev));
    };

    return () => {
      ws.close();
    };
  }, [roomId]);

  if (!socket) {
    return (
      <CanvasLoader
        title="Connecting to Canvas..."
        subtitle={`Joining collaborative room #${roomId}`}
      />
    );
  }

  return (
    <div className="min-h-screen bg-black">
      {!shapesLoaded && (
        <CanvasLoader
          title="Loading Canvas..."
          subtitle="Fetching existing shapes and preparing board"
        />
      )}

      <div className="h-[60px] px-4 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 flex items-center justify-center gap-1.5 shadow-sm transition-colors duration-200">
        {TOOL_BUTTONS.map((tool) => {
          const isActive = shape === tool.id;
          return (
            <button
              key={tool.id}
              suppressHydrationWarning
              onClick={() => setShape(shape !== tool.id ? tool.id : "null")}
              title={tool.title}
              className={`w-10 h-10 inline-flex items-center justify-center rounded-md text-lg transition-all cursor-pointer shadow-xs ${
                isActive
                  ? "border-2 border-indigo-600 dark:border-indigo-400 bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-200"
                  : "border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 hover:border-indigo-400"
              }`}
            >
              {tool.label}
            </button>
          );
        })}

        <div className="w-px h-7 bg-gray-200 dark:bg-slate-700 mx-2" />

        <button
          id="delete-btn"
          suppressHydrationWarning
          title="Delete"
          className="w-10 h-10 inline-flex items-center justify-center rounded-md text-lg bg-red-500 hover:bg-red-600 text-white border border-red-600 cursor-pointer shadow-xs transition-colors"
        >
          🗑
        </button>

        <Link
          href="/canvas"
          title="Switch Room"
          className="ml-2 px-3 py-2 rounded-md border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-xs font-medium text-gray-700 dark:text-slate-200 hover:border-indigo-500 dark:hover:border-indigo-400 transition-colors"
        >
          Room #{roomId}
        </Link>

        <ThemeToggle className="ml-1" />
      </div>

      <div
        id="context-menu"
        style={{
          position: "absolute",
          display: "none",
          background: "#222",
          color: "white",
          border: "1px solid #444",
          borderRadius: "6px",
          fontFamily: "sans-serif",
          zIndex: 1000,
          width: "120px",
        }}
      >
        <div
          className="menu-item"
          data-action="cut"
          style={{ padding: "8px", cursor: "pointer" }}
        >
          ✂️ Cut
        </div>
        <div
          className="menu-item"
          data-action="copy"
          style={{ padding: "8px", cursor: "pointer" }}
        >
          📋 Copy
        </div>
        <div
          className="menu-item"
          data-action="paste"
          style={{ padding: "8px", cursor: "pointer" }}
        >
          📎 Paste
        </div>
      </div>

      <Canvas
        roomId={roomId}
        socket={socket}
        S_shape={shape}
        onReady={() => setShapesLoaded(true)}
      />
      <PromptBar roomId={roomId} socket={socket} />
    </div>
  );
}

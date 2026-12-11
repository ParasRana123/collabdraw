"use client";

import { FormEvent, useState } from "react";
import { ChevronDown, ChevronUp, Loader2, Send, Sparkles } from "lucide-react";
import type { ParsedCanvasShape } from "@/draw/promptParser";

const EXAMPLE_PROMPTS = [
  "draw a square of side 100 at distance 200 from center",
  "draw a circle of radius 60 at center",
  "draw a flowchart",
  "clear canvas",
];

interface PromptApiResponse {
  success: boolean;
  action?: "draw" | "clear";
  shapes?: ParsedCanvasShape[];
  summary?: string;
  message?: string;
  executedOnServer?: boolean;
}

export function PromptBar({
  roomId,
  socket,
}: {
  roomId: string;
  socket: WebSocket;
}) {
  const [prompt, setPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const runPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setStatus(null);

    try {
      const res = await fetch("/api/prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          roomId,
          canvasWidth: window.innerWidth,
          canvasHeight: Math.max(300, window.innerHeight - 60),
        }),
      });

      const data = (await res.json()) as PromptApiResponse;
      if (!res.ok || !data.success) {
        setStatus({
          type: "error",
          text: data.message || "Could not process prompt.",
        });
        return;
      }

      if (!data.executedOnServer) {
        if (socket.readyState !== WebSocket.OPEN) {
          setStatus({
            type: "error",
            text: "WebSocket is not connected yet. Please wait a moment.",
          });
          return;
        }

        if (data.action === "clear") {
          socket.send(
            JSON.stringify({
              type: "clear_room",
              roomId,
            })
          );
        } else if (Array.isArray(data.shapes)) {
          for (const shape of data.shapes) {
            socket.send(
              JSON.stringify({
                type: "draw_shape",
                roomId,
                shape: JSON.stringify(shape),
              })
            );
          }
        }
      }

      setPrompt("");
      setStatus({
        type: "success",
        text: data.summary || "Canvas updated.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to run prompt.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runPrompt(prompt);
  };

  if (isCollapsed) {
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40">
        <button
          type="button"
          suppressHydrationWarning
          onClick={() => setIsCollapsed(false)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/95 dark:bg-slate-900/95 text-gray-900 dark:text-white border border-gray-200 dark:border-slate-700 shadow-xl hover:border-indigo-500 transition-colors text-sm font-medium cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          AI Prompt
          <ChevronUp className="w-4 h-4 text-gray-400 dark:text-slate-400" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[min(94vw,760px)]">
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-gray-200 dark:border-slate-700/90 rounded-2xl shadow-2xl p-3 text-gray-900 dark:text-white transition-colors duration-200">
        <div className="flex items-center justify-between gap-2 mb-2 px-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-300">
            <Sparkles className="w-3.5 h-3.5" />
            Prompt to Draw (Room #{roomId})
          </div>
          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setIsCollapsed(true)}
            className="text-gray-400 dark:text-slate-400 hover:text-gray-700 dark:hover:text-white transition-colors p-0.5 cursor-pointer"
            title="Minimize prompt bar"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='Try: "draw a square of side 100 at the distance of 200 from the center"'
            suppressHydrationWarning
            disabled={isSubmitting}
            className="flex-1 bg-gray-50 dark:bg-slate-800/90 border border-gray-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSubmitting || !prompt.trim()}
            suppressHydrationWarning
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Draw
          </button>
        </form>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 px-1">
          {EXAMPLE_PROMPTS.map((example) => (
            <button
              key={example}
              type="button"
              suppressHydrationWarning
              disabled={isSubmitting}
              onClick={() => setPrompt(example)}
              className="text-xs px-2.5 py-1 rounded-full bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              {example}
            </button>
          ))}
        </div>

        {status && (
          <p
            className={`mt-2 px-1 text-xs ${
              status.type === "error"
                ? "text-red-600 dark:text-red-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {status.text}
          </p>
        )}
      </div>
    </div>
  );
}

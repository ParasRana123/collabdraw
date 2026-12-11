import { NextRequest, NextResponse } from "next/server";
import {
  CanvasBounds,
  ParsedCanvasShape,
  parseDrawPrompt,
} from "@/draw/promptParser";

interface PromptRequestBody {
  prompt?: string;
  roomId?: string;
  canvasWidth?: number;
  canvasHeight?: number;
}

async function tryLlmParse(
  prompt: string,
  bounds: CanvasBounds
): Promise<ParsedCanvasShape[] | null> {
  const openAiKey = process.env.OPENAI_API_KEY;
  if (!openAiKey) return null;

  const systemPrompt = [
    `Convert the user's drawing instruction into JSON: { "shapes": [...] }.`,
    `Canvas size: width=${bounds.width}, height=${bounds.height}, center=(${Math.round(
      bounds.width / 2
    )}, ${Math.round(bounds.height / 2)}).`,
    `Allowed shapes:`,
    `- {"type":"rect","x":number,"y":number,"width":number,"height":number}`,
    `- {"type":"circle","x":number,"y":number,"radius":number}`,
    `- {"type":"oval","x":number,"y":number,"width":number,"height":number}`,
    `- {"type":"line","x":number,"y":number,"x1":number,"y1":number}`,
    `- {"type":"arrow","x":number,"y":number,"x1":number,"y1":number,"headlen":10}`,
    `- {"type":"text","x":number,"y":number,"text":string,"fontSize":20,"color":"white"}`,
    `- {"type":"rhombus","x1":number,"y1":number,"x2":number,"y2":number}`,
  ].join("\n");

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content) as { shapes?: ParsedCanvasShape[] };
    return Array.isArray(parsed.shapes) && parsed.shapes.length > 0
      ? parsed.shapes
      : null;
  } catch {
    return null;
  }
}

async function tryMcpExecute(
  roomId: string,
  action: "draw" | "clear",
  shapes: ParsedCanvasShape[]
): Promise<boolean> {
  const mcpUrl = process.env.MCP_SERVER_URL;
  if (!mcpUrl || !roomId) return false;

  try {
    const toolCall =
      action === "clear"
        ? { name: "clear_canvas", arguments: { roomId } }
        : {
            name: "draw_diagram",
            arguments: {
              roomId,
              shapes: shapes.map(({ type, ...params }) => ({
                shape_type: type,
                params,
              })),
            },
          };

    const res = await fetch(`${mcpUrl.replace(/\/$/, "")}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: toolCall,
      }),
    });

    if (!res.ok) return false;
    const payload = (await res.json()) as {
      result?: { isError?: boolean };
      error?: unknown;
    };
    return !payload.error && !payload.result?.isError;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  let body: PromptRequestBody;
  try {
    body = (await req.json()) as PromptRequestBody;
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const roomId = typeof body.roomId === "string" ? body.roomId.trim() : "";
  const bounds: CanvasBounds = {
    width: typeof body.canvasWidth === "number" ? body.canvasWidth : 1200,
    height: typeof body.canvasHeight === "number" ? body.canvasHeight : 720,
  };

  if (!prompt) {
    return NextResponse.json(
      { success: false, message: "Prompt cannot be empty" },
      { status: 400 }
    );
  }

  const parsed = parseDrawPrompt(prompt, bounds);
  if (parsed.success) {
    const executedOnServer = await tryMcpExecute(
      roomId,
      parsed.action,
      parsed.shapes
    );
    return NextResponse.json({
      success: true,
      action: parsed.action,
      shapes: parsed.shapes,
      summary: parsed.summary,
      executedOnServer,
      source: executedOnServer ? "mcp" : "parser",
    });
  }

  const llmShapes = await tryLlmParse(prompt, bounds);
  if (llmShapes) {
    const executedOnServer = await tryMcpExecute(roomId, "draw", llmShapes);
    return NextResponse.json({
      success: true,
      action: "draw",
      shapes: llmShapes,
      summary: `Created ${llmShapes.length} shape(s) via AI prompt.`,
      executedOnServer,
      source: executedOnServer ? "mcp" : "llm",
    });
  }

  return NextResponse.json(
    {
      success: false,
      message: parsed.message,
    },
    { status: 422 }
  );
}

import { drawDiagramTool } from "./drawDiagram.js";
import { clearCanvasTool } from "./clearCanvas.js";
import { sendToBackend } from "../mcp/utils/websoketClient.js";

export interface DrawFromPromptInput {
  prompt: string;
  roomId: string;
  canvasWidth?: number;
  canvasHeight?: number;
}

interface CanvasBounds {
  width: number;
  height: number;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost
      );
    }
  }
  return dp[m]![n]!;
}

type Kind =
  | "square"
  | "rect"
  | "circle"
  | "oval"
  | "line"
  | "arrow"
  | "text"
  | "rhombus";

const VOCAB: Array<{ word: string; kind: Kind }> = [
  { word: "square", kind: "square" },
  { word: "rectangle", kind: "rect" },
  { word: "rect", kind: "rect" },
  { word: "box", kind: "rect" },
  { word: "circle", kind: "circle" },
  { word: "oval", kind: "oval" },
  { word: "ellipse", kind: "oval" },
  { word: "line", kind: "line" },
  { word: "arrow", kind: "arrow" },
  { word: "text", kind: "text" },
  { word: "label", kind: "text" },
  { word: "rhombus", kind: "rhombus" },
  { word: "diamond", kind: "rhombus" },
];

function detectKind(clause: string): Kind | null {
  const tokens = clause
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    const exact = VOCAB.find((entry) => entry.word === token);
    if (exact) return exact.kind;
  }

  let best: Kind | null = null;
  let bestDist = Infinity;
  for (const token of tokens) {
    if (token.length < 4) continue;
    for (const entry of VOCAB) {
      if (entry.word.length < 4) continue;
      const dist = levenshtein(token, entry.word);
      const maxAllowed = entry.word.length >= 6 ? 2 : 1;
      if (dist <= maxAllowed && dist < bestDist) {
        bestDist = dist;
        best = entry.kind;
      }
    }
  }

  return best;
}

function num(regex: RegExp, text: string): number | null {
  const match = text.match(regex);
  if (!match?.[1]) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : null;
}

function resolveCenter(clause: string, bounds: CanvasBounds) {
  const cx = Math.round(bounds.width / 2);
  const cy = Math.round(bounds.height / 2);

  const explicit = clause.match(
    /\b(?:at|x\s*[:=]?\s*)\(?\s*(-?\d+(?:\.\d+)?)\s*(?:,|\s+y\s*[:=]?\s*)\s*(-?\d+(?:\.\d+)?)\s*\)?/i
  );
  if (explicit?.[1] && explicit?.[2]) {
    return { cx: Math.round(Number(explicit[1])), cy: Math.round(Number(explicit[2])) };
  }

  const distFromCenter =
    num(
      /(?:distance\s*(?:of)?\s*|away\s*(?:by)?\s*)(\d+(?:\.\d+)?)\s*(?:px|pixels?)?\s*(?:from|of)?\s*(?:the\s*)?(?:center|centre|middle)/i,
      clause
    ) ??
    num(
      /(\d+(?:\.\d+)?)\s*(?:px|pixels?)?\s*(?:to\s+the\s+|from\s+the\s+)?(?:left|right|above|below|top|bottom|up|down)?\s*(?:of|from)\s*(?:the\s*)?(?:center|centre|middle)/i,
      clause
    );

  if (distFromCenter !== null) {
    let dx = 0;
    let dy = 0;
    if (/\b(left|west)\b/i.test(clause)) dx -= 1;
    if (/\b(right|east)\b/i.test(clause)) dx += 1;
    if (/\b(top|above|up|north)\b/i.test(clause)) dy -= 1;
    if (/\b(bottom|below|down|south)\b/i.test(clause)) dy += 1;

    if (dx === 0 && dy === 0) {
      dx = 1;
    } else {
      const mag = Math.hypot(dx, dy);
      dx /= mag;
      dy /= mag;
    }
    return {
      cx: Math.round(cx + dx * distFromCenter),
      cy: Math.round(cy + dy * distFromCenter),
    };
  }

  return { cx, cy };
}

export function parsePromptToDiagramShapes(
  prompt: string,
  bounds: CanvasBounds = { width: 1200, height: 720 }
): Array<{ shape_type: string; params: Record<string, unknown> }> {
  const clauses = prompt
    .split(/(?:\s+then\s+|\s+and\s+(?=draw|add|create|make|put|write)|[;\n]+)/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const out: Array<{ shape_type: string; params: Record<string, unknown> }> = [];
  for (const clause of clauses) {
    const kind = detectKind(clause);
    if (!kind) continue;
    const { cx, cy } = resolveCenter(clause, bounds);

    const wh = clause.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/i);
    const width =
      (wh?.[1] ? Number(wh[1]) : null) ??
      num(/\b(?:width|side|size)\s*(?:length|of|=|:)?\s*(\d+(?:\.\d+)?)/i, clause) ??
      (kind === "square" ? 100 : 160);
    const height =
      (wh?.[2] ? Number(wh[2]) : null) ??
      num(/\bheight\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/i, clause) ??
      (kind === "square" ? width : 90);
    const radius =
      num(/\bradius\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/i, clause) ?? 60;

    if (kind === "square" || kind === "rect") {
      const w = Math.max(10, Math.round(width));
      const h = Math.max(10, Math.round(kind === "square" ? width : height));
      out.push({
        shape_type: "rect",
        params: { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), width: w, height: h },
      });
    } else if (kind === "circle") {
      out.push({
        shape_type: "circle",
        params: { x: cx, y: cy, radius: Math.max(5, Math.round(radius)) },
      });
    } else if (kind === "oval") {
      out.push({
        shape_type: "oval",
        params: { x: cx, y: cy, width: Math.round(width), height: Math.round(height) },
      });
    } else if (kind === "rhombus") {
      out.push({
        shape_type: "rhombus",
        params: {
          x1: Math.round(cx - width / 2),
          y1: Math.round(cy - height / 2),
          x2: Math.round(cx + width / 2),
          y2: Math.round(cy + height / 2),
        },
      });
    } else if (kind === "line" || kind === "arrow") {
      out.push({
        shape_type: kind,
        params: { x: cx - 80, y: cy, x1: cx + 80, y1: cy },
      });
    } else if (kind === "text") {
      const quoted = clause.match(/["']([^"']+)["']/);
      out.push({
        shape_type: "text",
        params: { x: cx, y: cy, text: quoted?.[1] || "Label" },
      });
    }
  }
  return out;
}

export async function drawFromPromptTool(
  { prompt, roomId, canvasWidth = 1200, canvasHeight = 720 }: DrawFromPromptInput,
  deps: { sendToBackend: typeof sendToBackend } = { sendToBackend }
) {
  const trimmed = String(prompt ?? "").trim();
  const normalizedRoomId = String(roomId ?? "").trim();

  if (!trimmed || !normalizedRoomId) {
    return {
      success: false,
      message: "Missing required parameters: prompt or roomId",
    };
  }

  if (/\b(clear\s*(the\s*)?(canvas|board|room)|reset\s*canvas)\b/i.test(trimmed)) {
    return clearCanvasTool({ roomId: normalizedRoomId }, deps);
  }

  const shapes = parsePromptToDiagramShapes(trimmed, {
    width: canvasWidth,
    height: canvasHeight,
  });

  if (shapes.length === 0) {
    return {
      success: false,
      message: `Could not parse shapes from prompt: "${trimmed}"`,
    };
  }

  return drawDiagramTool({ roomId: normalizedRoomId, shapes }, deps);
}

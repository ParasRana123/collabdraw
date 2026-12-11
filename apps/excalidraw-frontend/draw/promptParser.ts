export interface CanvasBounds {
  width: number;
  height: number;
}

export type ParsedCanvasShape =
  | { type: "rect"; x: number; y: number; width: number; height: number }
  | { type: "circle"; x: number; y: number; radius: number }
  | { type: "oval"; x: number; y: number; width: number; height: number }
  | { type: "line"; x: number; y: number; x1: number; y1: number }
  | { type: "arrow"; x: number; y: number; x1: number; y1: number; headlen: number }
  | { type: "text"; x: number; y: number; text: string; fontSize: number; color: string }
  | { type: "rhombus"; x1: number; y1: number; x2: number; y2: number };

export type PromptParseResult =
  | {
      success: true;
      action: "draw";
      shapes: ParsedCanvasShape[];
      summary: string;
    }
  | {
      success: true;
      action: "clear";
      shapes: [];
      summary: string;
    }
  | {
      success: false;
      message: string;
    };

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

type CanonicalShapeKind =
  | "square"
  | "rect"
  | "circle"
  | "oval"
  | "line"
  | "arrow"
  | "text"
  | "rhombus";

const SHAPE_VOCAB: Array<{ word: string; kind: CanonicalShapeKind }> = [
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

function detectShapeKind(clause: string): CanonicalShapeKind | null {
  const tokens = clause
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    const exact = SHAPE_VOCAB.find((entry) => entry.word === token);
    if (exact) return exact.kind;
  }

  // Fuzzy match for common typos such as "sqaaure", "circel", "rectangel", "diamnd"
  let bestKind: CanonicalShapeKind | null = null;
  let bestDist = Infinity;
  for (const token of tokens) {
    if (token.length < 4) continue;
    for (const entry of SHAPE_VOCAB) {
      if (entry.word.length < 4) continue;
      const dist = levenshtein(token, entry.word);
      const maxAllowed = entry.word.length >= 6 ? 2 : 1;
      if (dist <= maxAllowed && dist < bestDist) {
        bestDist = dist;
        bestKind = entry.kind;
      }
    }
  }

  if (!bestKind && /\b(write|say|put)\b/i.test(clause)) {
    return "text";
  }

  return bestKind;
}

function extractNumber(regex: RegExp, text: string): number | null {
  const match = text.match(regex);
  if (!match || !match[1]) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : null;
}

function resolveAnchorCenter(
  clause: string,
  bounds: CanvasBounds
): { cx: number; cy: number } {
  const centerX = Math.round(bounds.width / 2);
  const centerY = Math.round(bounds.height / 2);

  // Explicit (x, y) or x <n> y <n>
  const explicitXY = clause.match(
    /\b(?:at|x\s*[:=]?\s*)\(?\s*(-?\d+(?:\.\d+)?)\s*(?:,|\s+y\s*[:=]?\s*)\s*(-?\d+(?:\.\d+)?)\s*\)?/i
  );
  if (explicitXY && explicitXY[1] && explicitXY[2]) {
    return {
      cx: Math.round(Number(explicitXY[1])),
      cy: Math.round(Number(explicitXY[2])),
    };
  }

  // Distance from center: e.g. "at the distance of 200 from the center", "200px left of center"
  const distFromCenter =
    extractNumber(
      /(?:distance\s*(?:of)?\s*|away\s*(?:by)?\s*)(\d+(?:\.\d+)?)\s*(?:px|pixels?)?\s*(?:from|of)?\s*(?:the\s*)?(?:center|centre|middle)/i,
      clause
    ) ??
    extractNumber(
      /(\d+(?:\.\d+)?)\s*(?:px|pixels?)?\s*(?:to\s+the\s+|from\s+the\s+)?(?:left|right|above|below|top|bottom|up|down)?\s*(?:of|from)\s*(?:the\s*)?(?:center|centre|middle)/i,
      clause
    );

  if (distFromCenter !== null) {
    const angleMatch = clause.match(/(-?\d+(?:\.\d+)?)\s*(?:deg|degree|degrees)/i);
    if (angleMatch && angleMatch[1]) {
      const rad = (Number(angleMatch[1]) * Math.PI) / 180;
      return {
        cx: Math.round(centerX + distFromCenter * Math.cos(rad)),
        cy: Math.round(centerY + distFromCenter * Math.sin(rad)),
      };
    }

    let dx = 0;
    let dy = 0;
    if (/\b(left|west)\b/i.test(clause)) dx -= 1;
    if (/\b(right|east)\b/i.test(clause)) dx += 1;
    if (/\b(top|above|up|north)\b/i.test(clause)) dy -= 1;
    if (/\b(bottom|below|down|south)\b/i.test(clause)) dy += 1;

    if (dx === 0 && dy === 0) {
      dx = 1; // Default direction along +x so Euclidean distance from center equals distFromCenter.
    } else {
      const mag = Math.hypot(dx, dy);
      dx /= mag;
      dy /= mag;
    }

    return {
      cx: Math.round(centerX + dx * distFromCenter),
      cy: Math.round(centerY + dy * distFromCenter),
    };
  }

  if (/\b(center|centre|middle)\b/i.test(clause)) {
    return { cx: centerX, cy: centerY };
  }

  if (/\btop[\s-]?left\b/i.test(clause)) {
    return { cx: Math.round(bounds.width * 0.22), cy: Math.round(bounds.height * 0.22) };
  }
  if (/\btop[\s-]?right\b/i.test(clause)) {
    return { cx: Math.round(bounds.width * 0.78), cy: Math.round(bounds.height * 0.22) };
  }
  if (/\bbottom[\s-]?left\b/i.test(clause)) {
    return { cx: Math.round(bounds.width * 0.22), cy: Math.round(bounds.height * 0.78) };
  }
  if (/\bbottom[\s-]?right\b/i.test(clause)) {
    return { cx: Math.round(bounds.width * 0.78), cy: Math.round(bounds.height * 0.78) };
  }
  if (/\bleft\b/i.test(clause)) {
    return { cx: Math.round(bounds.width * 0.25), cy: centerY };
  }
  if (/\bright\b/i.test(clause)) {
    return { cx: Math.round(bounds.width * 0.75), cy: centerY };
  }
  if (/\b(top|above)\b/i.test(clause)) {
    return { cx: centerX, cy: Math.round(bounds.height * 0.22) };
  }
  if (/\b(bottom|below)\b/i.test(clause)) {
    return { cx: centerX, cy: Math.round(bounds.height * 0.78) };
  }

  return { cx: centerX, cy: centerY };
}

function extractDimensions(clause: string, kind: CanonicalShapeKind) {
  const whMatch = clause.match(
    /(\d+(?:\.\d+)?)\s*(?:px)?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(?:px)?/i
  );
  const width =
    (whMatch?.[1] ? Number(whMatch[1]) : null) ??
    extractNumber(/\bwidth\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/i, clause) ??
    extractNumber(/\bside\s*(?:length|of|=|:)?\s*(\d+(?:\.\d+)?)/i, clause) ??
    extractNumber(/\bsize\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/i, clause);

  const height =
    (whMatch?.[2] ? Number(whMatch[2]) : null) ??
    extractNumber(/\bheight\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/i, clause) ??
    (kind === "square" ? width : null);

  const radius =
    extractNumber(/\bradius\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/i, clause) ??
    (() => {
      const diameter = extractNumber(
        /\bdiameter\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/i,
        clause
      );
      return diameter ? diameter / 2 : null;
    })();

  const length = extractNumber(/\blength\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)/i, clause);

  return {
    width: width ?? (kind === "square" ? 100 : 160),
    height: height ?? (kind === "square" ? 100 : 90),
    radius: radius ?? 60,
    length: length ?? 160,
  };
}

function parseSingleClause(
  clause: string,
  bounds: CanvasBounds
): ParsedCanvasShape | null {
  const kind = detectShapeKind(clause);
  if (!kind) return null;

  const { cx, cy } = resolveAnchorCenter(clause, bounds);
  const dims = extractDimensions(clause, kind);

  switch (kind) {
    case "square": {
      const side = Math.max(10, Math.round(dims.width));
      return {
        type: "rect",
        x: Math.round(cx - side / 2),
        y: Math.round(cy - side / 2),
        width: side,
        height: side,
      };
    }
    case "rect": {
      const w = Math.max(10, Math.round(dims.width));
      const h = Math.max(10, Math.round(dims.height));
      return {
        type: "rect",
        x: Math.round(cx - w / 2),
        y: Math.round(cy - h / 2),
        width: w,
        height: h,
      };
    }
    case "circle": {
      return {
        type: "circle",
        x: cx,
        y: cy,
        radius: Math.max(5, Math.round(dims.radius)),
      };
    }
    case "oval": {
      const w = Math.max(20, Math.round(dims.width));
      const h = Math.max(20, Math.round(dims.height));
      return {
        type: "oval",
        x: cx,
        y: cy,
        width: w,
        height: h,
      };
    }
    case "rhombus": {
      const w = Math.max(20, Math.round(dims.width));
      const h = Math.max(20, Math.round(dims.height));
      return {
        type: "rhombus",
        x1: Math.round(cx - w / 2),
        y1: Math.round(cy - h / 2),
        x2: Math.round(cx + w / 2),
        y2: Math.round(cy + h / 2),
      };
    }
    case "line":
    case "arrow": {
      const fromTo = clause.match(
        /from\s*\(?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)?\s*to\s*\(?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)?/i
      );
      let x = Math.round(cx - dims.length / 2);
      let y = cy;
      let x1 = Math.round(cx + dims.length / 2);
      let y1 = cy;
      if (fromTo && fromTo[1] && fromTo[2] && fromTo[3] && fromTo[4]) {
        x = Math.round(Number(fromTo[1]));
        y = Math.round(Number(fromTo[2]));
        x1 = Math.round(Number(fromTo[3]));
        y1 = Math.round(Number(fromTo[4]));
      }
      return kind === "arrow"
        ? { type: "arrow", x, y, x1, y1, headlen: 10 }
        : { type: "line", x, y, x1, y1 };
    }
    case "text": {
      const quoted = clause.match(/["']([^"']+)["']/);
      const afterKeyword = clause.match(
        /(?:text|label|write|say)\s+(.+?)(?:\s+at\b|\s+in\b|$)/i
      );
      const text =
        quoted?.[1]?.trim() ||
        afterKeyword?.[1]?.trim() ||
        "Label";
      const fontSize =
        extractNumber(/\b(?:font\s*size|size)\s*(?:of|=|:)?\s*(\d+)/i, clause) ??
        20;
      return {
        type: "text",
        x: cx,
        y: cy,
        text,
        fontSize,
        color: "white",
      };
    }
  }
}

function buildTemplateShapes(
  prompt: string,
  bounds: CanvasBounds
): ParsedCanvasShape[] | null {
  const lower = prompt.toLowerCase();
  const cx = Math.round(bounds.width / 2);
  const cy = Math.round(bounds.height / 2);

  if (/\b(flowchart|flow\s*chart|process\s*flow)\b/.test(lower)) {
    return [
      { type: "rect", x: cx - 280, y: cy - 35, width: 140, height: 70 },
      { type: "text", x: cx - 238, y: cy - 10, text: "Start", fontSize: 18, color: "white" },
      { type: "arrow", x: cx - 140, y: cy, x1: cx - 70, y1: cy, headlen: 10 },
      { type: "rhombus", x1: cx - 70, y1: cy - 55, x2: cx + 70, y2: cy + 55 },
      { type: "text", x: cx - 38, y: cy - 10, text: "Check?", fontSize: 18, color: "white" },
      { type: "arrow", x: cx + 70, y: cy, x1: cx + 140, y1: cy, headlen: 10 },
      { type: "rect", x: cx + 140, y: cy - 35, width: 140, height: 70 },
      { type: "text", x: cx + 185, y: cy - 10, text: "Done", fontSize: 18, color: "white" },
    ];
  }

  if (/\b(architecture|system\s*design|microservice)\b/.test(lower)) {
    return [
      { type: "rect", x: cx - 300, y: cy - 40, width: 140, height: 80 },
      { type: "text", x: cx - 260, y: cy - 10, text: "Client", fontSize: 18, color: "white" },
      { type: "arrow", x: cx - 160, y: cy, x1: cx - 80, y1: cy, headlen: 10 },
      { type: "rect", x: cx - 80, y: cy - 40, width: 160, height: 80 },
      { type: "text", x: cx - 45, y: cy - 10, text: "API Server", fontSize: 18, color: "white" },
      { type: "arrow", x: cx + 80, y: cy, x1: cx + 160, y1: cy, headlen: 10 },
      { type: "oval", x: cx + 230, y: cy, width: 140, height: 80 },
      { type: "text", x: cx + 190, y: cy - 10, text: "Database", fontSize: 18, color: "white" },
    ];
  }

  return null;
}

export function parseDrawPrompt(
  rawPrompt: string,
  bounds: CanvasBounds = { width: 1200, height: 720 }
): PromptParseResult {
  const prompt = rawPrompt.trim();
  if (!prompt) {
    return { success: false, message: "Please enter a drawing prompt." };
  }

  const safeBounds: CanvasBounds = {
    width: Math.max(400, bounds.width || 1200),
    height: Math.max(300, bounds.height || 720),
  };

  if (/\b(clear\s*(the\s*)?(canvas|board|room|screen)|reset\s*canvas)\b/i.test(prompt)) {
    return {
      success: true,
      action: "clear",
      shapes: [],
      summary: "Cleared all shapes from the room canvas.",
    };
  }

  const templateShapes = buildTemplateShapes(prompt, safeBounds);
  if (templateShapes) {
    return {
      success: true,
      action: "draw",
      shapes: templateShapes,
      summary: `Created ${templateShapes.length} diagram shapes.`,
    };
  }

  const clauses = prompt
    .split(/(?:\s+then\s+|\s+and\s+(?=draw|add|create|make|put|write)|[;\n]+)/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const shapes: ParsedCanvasShape[] = [];
  for (const clause of clauses) {
    const parsed = parseSingleClause(clause, safeBounds);
    if (parsed) {
      shapes.push(parsed);
    }
  }

  if (shapes.length === 0) {
    return {
      success: false,
      message:
        'Could not understand that shape prompt. Try e.g. "draw a square of side 100 at distance 200 from center", "draw a circle of radius 60 at center", or "draw a flowchart".',
    };
  }

  const summary =
    shapes.length === 1
      ? `Created ${shapes[0]!.type} shape on canvas.`
      : `Created ${shapes.length} shapes on canvas.`;

  return {
    success: true,
    action: "draw",
    shapes,
    summary,
  };
}

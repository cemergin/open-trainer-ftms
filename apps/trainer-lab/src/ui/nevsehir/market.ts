import type { Frame } from "../circuit-art";
import { cheeringAt, extraCrowds } from "../spectators";
import type { Art } from "./assets";
import type { ValleyView } from "./valley";
import { vergeShadow } from "./light";

type Ctx = CanvasRenderingContext2D;
// Trim transparent rows to the footprint (shoes, wheels or roots).
// Last column is the height in world metres.
const sprites = {
  fans: ["roadside", 815, 501, 666, 506, 2.1],
  spires: ["roadside", 806, 0, 685, 474, 5.1],
  olive: ["roadside", 70, 505, 606, 505, 3.3],
  carpets: ["market", 1, 0, 510, 496, 2.48],
  pottery: ["market", 513, 0, 500, 489, 1.46],
  nazar: ["market", 1025, 1, 510, 503, 2.77],
  tea: ["market", 2, 516, 508, 502, 2.15],
  lavender: ["market", 515, 530, 505, 461, 0.62],
  fruit: ["market", 1021, 542, 514, 429, 1.3],
} as const;
type Prop = keyof typeof sprites;

// A few short bazaars separated by stretches of open rock and orchard.
const left = [
  "carpets",
  "pottery",
  "olive",
  null,
  "lavender",
  "spires",
  null,
  "tea",
  null,
  "olive",
  "nazar",
  "lavender",
  null,
  "fruit",
  "olive",
  null,
  "spires",
  "lavender",
  "pottery",
  null,
] as const;
const right = [
  "nazar",
  "lavender",
  null,
  "olive",
  "fruit",
  null,
  "lavender",
  "carpets",
  "pottery",
  null,
  "spires",
  null,
  "olive",
  "lavender",
  null,
  "tea",
  "nazar",
  null,
  "olive",
  "lavender",
] as const;
export function decoration(
  index: number,
  side: number,
  crowds: boolean,
  hard: boolean,
): Prop | undefined {
  const at = index * 10 + 5 + side * 2;
  if (crowds && cheeringAt(at, hard) && (index + side + 3) % 3 !== 0) return "fans";
  const items = side < 0 ? left : right;
  return items[index % items.length] ?? undefined;
}

function sparkle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = "#fff4bf";
  ctx.fillRect(x - r, y - 0.25, r * 2, 0.5);
  ctx.fillRect(x - 0.25, y - r, 0.5, r * 2);
}

export function closeUp(ctx: Ctx, art: Art, kind: Prop, t: number): void {
  const [, , , w, h] = sprites[kind];
  const size = Math.min(340, (390 * h) / w);
  drawProp(ctx, art, kind, 0, 240, 374, size, sprites[kind][1], w, t);
}

function item(
  ctx: Ctx,
  art: Art,
  kind: Prop,
  seed: number,
  side: number,
  x: number,
  y: number,
  scale: number,
  t: number,
): void {
  const [, u, , w, h, height] = sprites[kind];
  const size = height * 55 * scale;
  const subset = kind === "fans" && seed % 3 !== 0;
  const sourceWidth = subset ? 323 : w;
  const sourceX = u + (subset && seed % 2 ? w - sourceWidth : 0);
  const width = (size * sourceWidth) / h;
  const anchor = x + side * (kind === "spires" ? 224 : 173) * scale;
  if (side === 1 ? anchor > 480 : anchor < 0) return;
  const middle = anchor + (side * width) / 2;
  drawProp(ctx, art, kind, seed, middle, y, size, sourceX, sourceWidth, t);
}

function drawProp(
  ctx: Ctx,
  art: Art,
  kind: Prop,
  seed: number,
  middle: number,
  y: number,
  size: number,
  sourceX: number,
  sourceWidth: number,
  t: number,
): void {
  const [source, , v, , h, height] = sprites[kind];
  const scale = size / (55 * height);
  const width = (size * sourceWidth) / h;
  ctx.save();
  ctx.translate(middle, y);
  vergeShadow(ctx, width, size);
  if (seed % 2 && kind !== "fans") ctx.scale(-1, 1);
  // Cheer from the ankles. Both feet stay on the contact shadow.
  if (kind === "fans") ctx.transform(1, 0, 0.018 * Math.sin(t * 6 + seed), 1, 0, 0);
  ctx.drawImage(art[source], sourceX, v, sourceWidth, h, -width / 2, -size, width, size);
  if (kind === "nazar") {
    for (const [sx, sy] of [
      [-0.34, -0.66],
      [0.06, -0.72],
      [0.24, -0.53],
    ] as const) {
      const pulse = Math.max(0, Math.cos(t * 2 + sx * 17 + seed)) ** 12;
      if (pulse > 0.1) sparkle(ctx, sx * width, sy * size, size * 0.05 * pulse);
    }
  }
  if (kind === "tea") {
    ctx.lineWidth = scale * 1.4;
    ctx.strokeStyle = "#fff0d386";
    ctx.beginPath();
    for (let j = 0; j < 18; j++) {
      ctx.lineTo(-width * 0.1 + scale * 2 * Math.sin(j * 0.5 - t * 4), -size * 0.79 - j * scale);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function verge(ctx: Ctx, view: ValleyView, art: Art, frame: Frame, t: number): void {
  const start = Math.floor(view.meters / 10);
  for (let i = start + 7; i >= start - 1; i--) {
    for (const side of [1, -1]) {
      const ahead = i * 10 + 5 + side * 2 - view.meters;
      if (ahead < -2 || ahead > 68) continue;
      const kind = decoration(i, side, frame.crowds !== false, extraCrowds(frame));
      const { x, y, scale } = view.project(ahead);
      ctx.globalAlpha = Math.min(1, (68 - ahead) / 32);
      if (kind) item(ctx, art, kind, i * 5 + side + 5, side, x, y, scale, t);
      const near = view.project(ahead - 2.1);
      if (i % 3 !== 0 && ahead > 0)
        item(ctx, art, "lavender", i, side, near.x, near.y, near.scale * 1.03, t);
    }
  }
  ctx.globalAlpha = 1;
}

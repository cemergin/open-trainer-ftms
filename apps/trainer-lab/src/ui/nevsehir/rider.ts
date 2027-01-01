import { leg, bibShorts, point, yaw } from "./legs";
import { bike, type Point } from "../rider-geometry";
import { wheelRotation } from "../bike-motion";
import { bibLabel, type RiderKit } from "../../rider-kit";
import type { ValleyView } from "./valley";

type Ctx = CanvasRenderingContext2D;
function line(ctx: Ctx, a: Point, b: Point, size: number, color: string | CanvasGradient): void {
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.stroke();
}

function wheel(ctx: Ctx, axle: Point, turn: number): void {
  ctx.save();
  ctx.translate(...point(axle));
  ctx.transform(yaw, -0.13, 0, 1, 0, 0);
  for (const [r, width, color] of [
    [321, 34, "#110f17"],
    [311, 18, "#453c41"],
    [283, 43, "#201d25"],
    [260, 5, "#bfb4ad"],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 18; i++) {
    const a = turn + (i * Math.PI) / 9;
    line(ctx, [0, 0], [260 * Math.cos(a), 260 * Math.sin(a)], 3, "#30292d9e");
  }
  ctx.strokeStyle = "#ffd3a4";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 331, Math.PI * 0.93, Math.PI * 1.52);
  ctx.stroke();
  ctx.restore();
}

function frame(ctx: Ctx, kit: RiderKit, turn: number): void {
  wheel(ctx, bike.front, turn);
  const bottom = point(bike.bottom);
  const rear = point(bike.axle);
  const seat = point(bike.seat);
  const head = point(bike.head);
  for (const [a, b] of [
    [seat, head],
    [bottom, head],
    [bottom, seat],
    [head, point(bike.front)],
    [seat, point(bike.saddle)],
  ] as const) {
    line(ctx, a, b, 44, "#15111c");
    line(ctx, a, b, 29, kit.bike);
    line(ctx, [a[0] - 9, a[1]], [b[0] - 9, b[1]], 6, "#fff0bc");
  }
  wheel(ctx, bike.axle, turn);
  for (const offset of [0, 14, 27]) {
    line(ctx, [rear[0] + offset, rear[1] - 40], [rear[0] + offset, rear[1] + 37], 13, "#888080");
  }
  line(ctx, rear, seat, 21, "#191721");
  line(ctx, rear, bottom, 16, "#100f1a");
  line(ctx, [24, -412], [118, -385], 6, "#b6a491");
  line(ctx, [25, -256], [115, -161], 7, "#161319");
  line(ctx, [-15, -1028], [123, -1040], 41, "#13121a");
}

function kitRegion(r: number, g: number, b: number, y: number): number {
  if (g > b + 32 && g > r * 0.88) return 0;
  if (y < 0.19 && b > 60) return 1;
  if (r > g * 1.22 && r > 64) return 2;
  return y > 0.84 ? 3 : -1;
}

// Recolour the photographic jersey once per kit, preserving its folds and rim light.
export function uniform(photo: HTMLImageElement, kit: RiderKit): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = photo.naturalWidth;
  sprite.height = photo.naturalHeight;
  const ctx = sprite.getContext("2d");
  if (!ctx) return sprite;
  ctx.drawImage(photo, 0, 0);
  const pixels = ctx.getImageData(0, 0, sprite.width, sprite.height);
  const colors = [kit.jersey, kit.helmet, kit.skin, kit.shorts].map((c) =>
    parseInt(c.slice(1), 16),
  );
  const exposure = [690, 900, 530, 193];
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0,
      g = data[i + 1] ?? 0,
      b = data[i + 2] ?? 0;
    const y = i / (4 * sprite.width * sprite.height);
    // Feather the photographic waist into the moving bib, retaining both hands.
    const x = ((i / 4) % sprite.width) / sprite.width;
    if (y > 0.82 && x > 0.11 && x < 0.79) {
      data[i + 3] = (data[i + 3] ?? 0) * Math.max(0, 1 - (y - 0.82) / 0.068);
    }
    const region = kitRegion(r, g, b, y);
    const rgb = colors[region];
    const baseline = exposure[region];
    if (rgb === undefined || baseline === undefined) continue;
    const gain = (r + 2 * g + b) / baseline;
    const rim = Math.max(0, gain - 1) * 150;
    data[i] = (rgb >> 16) * gain + rim;
    data[i + 1] = ((rgb >> 8) & 255) * gain + rim;
    data[i + 2] = (rgb & 255) * gain + rim;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.fillStyle = parseInt(kit.jersey.slice(3, 5), 16) > 135 ? "#14111e" : "#fff9ed";
  ctx.font = "italic 900 132px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.translate(sprite.width * 0.52, sprite.height * 0.51);
  ctx.rotate(0.065);
  ctx.fillText(bibLabel(kit), 0, 0);
  return sprite;
}

export function cyclist(
  ctx: Ctx,
  view: ValleyView,
  kit: RiderKit,
  jersey: HTMLCanvasElement,
  ahead: number,
  lane: number,
  phase: number,
  reach: number,
  speed: number,
  player = false,
): void {
  const { x, y, scale } = view.project(ahead, lane);
  ctx.save();
  ctx.translate(x - 6 * scale, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#1d102e69";
  ctx.beginPath();
  ctx.ellipse(25, 1, 53, 5, 0.19, 0, 2 * Math.PI);
  ctx.fill();
  if (player) {
    ctx.strokeStyle = "#dbff93c9";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(7, -3, 32, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.scale(0.075, 0.075);
  ctx.transform(1, 0, -view.bend * 0.00075 * Math.min(1, speed / 30), 1, 0, 0);
  ctx.lineCap = "round";
  line(ctx, [-214, -1076], [338, -1070], 26, "#15141d");
  line(ctx, [165, -1070], point(bike.head), 31, "#23232b");
  leg(ctx, kit, -1, phase, reach);
  frame(ctx, kit, wheelRotation(view.meters + ahead));
  leg(ctx, kit, 1, phase, reach);
  bibShorts(ctx, kit.shorts, phase);
  line(ctx, [-17, -965], [114, -963], 21, "#131219");
  line(ctx, [-14, -961], [44, -957], 4, "#b09275");
  ctx.translate(48 + phase * 6, -1010 + phase * phase * 4);
  ctx.rotate(phase * 0.02);
  for (const side of [-1, 1]) line(ctx, [side * 276, -41], [side * 263, 38], 25, "#16151b");
  ctx.drawImage(jersey, -301, -641, 622, 654);
  ctx.restore();
}

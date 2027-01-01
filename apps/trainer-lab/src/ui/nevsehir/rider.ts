import { bike, legPose, type Point } from "../rider-geometry";
import { wheelRotation } from "../bike-motion";
import { bibLabel, type RiderKit } from "../../rider-kit";
import type { ValleyView } from "./valley";

type Ctx = CanvasRenderingContext2D;
function point([forward, up]: Point, side = 0): Point {
  return [forward * 0.25 + side * 0.97, -up - forward * 0.13 + side * 0.033];
}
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
  ctx.transform(0.25, -0.13, 0, 1, 0, 0);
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

function limb(ctx: Ctx, a: Point, b: Point, start: number, end: number, color: string): void {
  const [x, y] = a;
  const [u, v] = b;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(y - v, x - u) + Math.PI / 2);
  const length = Math.hypot(u - x, v - y);
  const light = ctx.createLinearGradient(-start, 0, start, 0);
  light.addColorStop(0, "#ffcb8f");
  light.addColorStop(0.16, color);
  light.addColorStop(0.65, color);
  light.addColorStop(1, "#271c29");
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(0, 0, start, Math.PI, 2 * Math.PI);
  ctx.lineTo(end, length);
  ctx.arc(0, length, end, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  const shadow = ctx.createLinearGradient(-start, 0, start, 0);
  shadow.addColorStop(0, "#22152800");
  shadow.addColorStop(0.75, "#150c2477");
  shadow.addColorStop(1, "#0b09179a");
  ctx.fillStyle = shadow;
  ctx.fill();
  ctx.restore();
}

function leg(ctx: Ctx, kit: RiderKit, side: number, phase: number, reach: number): void {
  const { ankle, knee, pedal, heel, toe } = legPose(phase * side, reach * side);
  const foot = point(ankle, side * 122);
  const joint = point(knee, side * 145);
  const hip = point(bike.hip, side * 103);
  const sock: Point = [foot[0] * 0.62 + joint[0] * 0.38, foot[1] * 0.62 + joint[1] * 0.38];
  const hem: Point = [hip[0] * 0.26 + joint[0] * 0.74, hip[1] * 0.26 + joint[1] * 0.74];
  line(ctx, point(bike.bottom), point(pedal, side * 76), 23, "#1c1723");
  limb(ctx, joint, foot, 63, 32, kit.skin);
  limb(ctx, sock, foot, 49, 38, "#fff7ea");
  line(ctx, point(heel, side * 122), point(toe, side * 122), 94, "#211c29");
  limb(ctx, point(toe, side * 122), point(heel, side * 122), 41, 47, "#fff9ee");
  line(ctx, [foot[0] - 20, foot[1] + 26], [foot[0] + 14, foot[1] + 30], 9, "#5d5759");
  limb(ctx, hip, joint, 101, 63, kit.skin);
  limb(ctx, hip, hem, 106, 81, kit.shorts);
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
    const fabric = g > b + 32 && g > r * 0.88;
    const region = fabric
      ? 0
      : y < 0.19 && b > 60
        ? 1
        : r > g * 1.22 && r > 64
          ? 2
          : y > 0.84
            ? 3
            : -1;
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
  leg(ctx, kit, -1, phase, reach);
  frame(ctx, kit, wheelRotation(view.meters + ahead));
  leg(ctx, kit, 1, phase, reach);
  ctx.translate(60 + phase * 9, -1010 + Math.abs(phase) * 7);
  ctx.rotate(phase * 0.02);
  for (const side of [-1, 1]) line(ctx, [side * 276, -41], [side * 263, 38], 25, "#16151b");
  ctx.drawImage(jersey, -301, -641, 622, 654);
  ctx.restore();
}

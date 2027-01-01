import { circuitMeters, racingLine } from "../../arcade";

type Ctx = CanvasRenderingContext2D;
const horizon = 116;
const lens = 6.8;
const height = 84;

interface Plane {
  x: number;
  scale: number;
}
export interface ValleyView {
  bend: number;
  meters: number;
  project: (ahead: number, lane?: number) => Plane & { y: number };
  row: (y: number) => Plane & { distance: number };
}

export function valleyView(meters: number, still: boolean): ValleyView {
  const bend = 90 * Math.sin((meters * Math.PI) / 125 + 0.65);
  const pan = still ? 0 : -68 * racingLine(meters);
  const center = (scale: number): number =>
    234 + pan * scale + bend * ((1 - scale) / (1 + 1.2 * scale)) ** 2;
  function project(ahead: number, lane = 0): Plane & { y: number } {
    const scale = lens / (lens + ahead);
    return { x: center(scale) + lane * 103 * scale, y: horizon + height * scale, scale };
  }
  function row(y: number): Plane & { distance: number } {
    const scale = (y - horizon) / height;
    return { x: center(scale), scale, distance: meters + lens / scale - lens };
  }
  return { bend, project, row, meters };
}

export function sky(
  ctx: Ctx,
  view: ValleyView,
  valley: HTMLImageElement,
  atlas: HTMLImageElement,
  t: number,
): void {
  const pan = view.bend * -0.16;
  ctx.drawImage(valley, -18 + pan, -1, 516, 184);
  const x = 227 + 45 * Math.sin(t / 36) + 1.4 * pan;
  ctx.drawImage(atlas, 170, 0, 435, 503, x, 4 + 4 * Math.cos(t / 11), 34, 40);
}

// Inverse perspective mapping. The same metre coordinate determines the
// asphalt texture, finish line, shoulder positions and rider contact points.
export function pavement(ctx: Ctx, view: ValleyView, road: HTMLImageElement): void {
  const size = road.naturalWidth;
  for (let y = horizon; y < 216; y += 0.5) {
    const { x, scale, distance } = view.row(y + 0.25);
    const width = 501 * scale;
    const sy = (1 - ((((distance / 9) % 1) + 1) % 1)) * (size - 1);
    const sourceHeight = Math.min(size - sy, Math.max(1, (0.0045 * size) / (scale * scale)));
    const left = x - width / 2;
    const right = x + width / 2;
    // Let the rocky slope show between the shoulders and the distant valley.
    ctx.globalAlpha = Math.min(1, scale * scale * 4);
    if (left > 0) ctx.drawImage(road, 0, sy, size * 0.135, sourceHeight, 0, y, left + 0.2, 0.5);
    if (right < 480)
      ctx.drawImage(
        road,
        size * 0.865,
        sy,
        size * 0.135,
        sourceHeight,
        right - 0.2,
        y,
        480 - right + 0.2,
        0.5,
      );
    ctx.globalAlpha = Math.min(1, scale * 15);
    ctx.drawImage(road, 0, sy, size, sourceHeight, left, y, width, 0.5);
    const lap = distance % circuitMeters;
    if (distance > 0 && lap > circuitMeters - 0.85) {
      for (let i = -7; i < 7; i++) {
        ctx.fillStyle = (i + Math.floor(lap / 0.425)) % 2 ? "#fff6dfda" : "#201929cb";
        ctx.fillRect(x + i * 22 * scale, y, 22 * scale, 0.5);
      }
    }
  }
  const haze = ctx.createLinearGradient(0, horizon, 0, 210);
  haze.addColorStop(0, "#ffc39b00");
  haze.addColorStop(0.08, "#ffc39b4a");
  haze.addColorStop(0.23, "#ffd4bc29");
  haze.addColorStop(1, "#2d19354a");
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon, 480, 216 - horizon);
  const sun = ctx.createRadialGradient(104, horizon, 0, 104, horizon, 152);
  sun.addColorStop(0, "#ffb86c82");
  sun.addColorStop(1, "#ffa56700");
  ctx.fillStyle = sun;
  ctx.fillRect(0, horizon, 480, 216 - horizon);
}

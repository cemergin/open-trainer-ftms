import { bike, type Point } from "../rider-geometry";
import { point, yaw, pitch, type Stroke } from "./legs";

type Ctx = CanvasRenderingContext2D;

// Sun at the left of the valley. Project height onto the road in the
// same direction for riders and stalls. Only the elevated parts lean.
const castX = 0.64,
  castY = 0.14;
export function onRoad([forward, up]: Point, lean: number, side = 0): Point {
  const [x, y] = point([forward, 0], side);
  return [x + (castX - lean) * up, y + castY * up];
}

function pool(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  shade: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(w, h);
  const falloff = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  falloff.addColorStop(0, shade);
  falloff.addColorStop(1, "#21132e00");
  ctx.fillStyle = falloff;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

export function vergeShadow(ctx: Ctx, width: number, size: number): void {
  pool(
    ctx,
    size * castX * 0.44,
    size * castY * 0.44,
    width * 0.62 + size * 0.42,
    size * 0.09,
    Math.atan2(castY, castX) * 0.65,
    "#311f39a8",
  );
  pool(ctx, 0, -size * 0.012, width * 0.62, size * 0.052, 0, "#201128de");
}

export function riderShadow(ctx: Ctx, lean: number, legs: readonly Stroke[]): void {
  ctx.save();
  ctx.lineCap = "round";
  pool(ctx, 105, -61, 300, 100, -0.45, "#20162f66");
  const ink = ctx.createLinearGradient(0, 0, 1230, 0);
  ink.addColorStop(0, "#23143099");
  ink.addColorStop(0.42, "#28193176");
  ink.addColorStop(1, "#341e3700");
  ctx.strokeStyle = ink;
  for (const [forward] of [bike.axle, bike.front]) {
    const [x, y] = point([forward, 0]);
    pool(ctx, x, y, 73, 24, -0.34, "#130e1bf5");
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(yaw, -pitch, castX - lean, castY, 0, 0);
    ctx.lineWidth = 49;
    ctx.beginPath();
    ctx.arc(0, bike.radius, bike.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(...onRoad(bike.axle, lean));
  ctx.lineTo(...onRoad(bike.bottom, lean));
  ctx.lineTo(...onRoad(bike.head, lean));
  ctx.lineTo(...onRoad(bike.front, lean));
  ctx.moveTo(...onRoad(bike.bottom, lean));
  ctx.lineTo(...onRoad(bike.saddle, lean));
  ctx.lineWidth = 15;
  ctx.stroke();
  ctx.beginPath();
  for (const { side, joints } of legs) {
    ctx.moveTo(...onRoad(joints.pedal, lean, side * 108));
    ctx.lineTo(...onRoad(joints.ankle, lean, side * 108));
    ctx.lineTo(...onRoad(joints.knee, lean, side * 105));
    ctx.lineTo(...onRoad(bike.hip, lean, side * 80));
  }
  ctx.lineWidth = 43;
  ctx.stroke();
  pool(ctx, ...onRoad([470, 1260], lean), 420, 78, 0.1, "#27163292");
  ctx.restore();
}

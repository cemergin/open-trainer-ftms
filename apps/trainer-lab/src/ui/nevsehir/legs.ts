import { bike, legPose, type Point } from "../rider-geometry";
import type { RiderKit } from "../../rider-kit";

type Ctx = CanvasRenderingContext2D;
export const yaw = 0.19;
export const pitch = 0.13;
export function point([forward, up]: Point, side = 0): Point {
  return [forward * yaw + side * 0.982, -up - forward * pitch + side * 0.025];
}

// Project the same rigid links as the pixel bike. Knees track the cleats,
// and the cuffs follow the thigh rather than rotating with the camera.
export interface Stroke {
  joints: ReturnType<typeof legPose>;
  side: number;
  hip: Point;
  knee: Point;
  ankle: Point;
  pedal: Point;
  heel: Point;
  toe: Point;
  crank: Point;
}
export function stroke(side: number, phase: number, reach: number): Stroke {
  const pose = legPose(phase * side, reach * side);
  const lateral = 108 * side;
  return {
    joints: pose,
    side,
    hip: point(bike.hip, side * 80),
    knee: point(pose.knee, side * 105),
    ankle: point(pose.ankle, lateral),
    pedal: point(pose.pedal, lateral),
    heel: point(pose.heel, lateral),
    toe: point(pose.toe, lateral),
    crank: point(pose.pedal, side * 68),
  };
}

function finish(ctx: Ctx, base: string, from: number, to: number, shade = 0): void {
  ctx.fillStyle = base;
  ctx.fill();
  const light = ctx.createLinearGradient(from, 0, to, 0);
  light.addColorStop(0, "#ffcd8c99");
  light.addColorStop(0.07, "#ffbc7840");
  light.addColorStop(0.32, "#fff1d705");
  light.addColorStop(0.8, "#190f2699");
  light.addColorStop(1, "#0c0815bf");
  ctx.fillStyle = light;
  ctx.fill();
  if (shade > 0) {
    ctx.fillStyle = "rgba(21,10,26," + String(shade) + ")";
    ctx.fill();
  }
}

function lowerLeg(ctx: Ctx, pose: Stroke, skin: string): void {
  const {
    knee: [x, y],
    ankle: [ax, ay],
  } = pose;
  ctx.save();
  ctx.translate(x, y);
  const length = Math.hypot(ax - x, ay - y);
  const angle = Math.atan2(x - ax, ay - y);
  const [hx, hy] = pose.hip;
  const topX = (hx - x) * 0.22,
    topY = (hy - y) * 0.22 - 19;
  // One uninterrupted contour from the shorts to the sock. The changing
  // shin angle moves the calf belly while the knee stays under the thigh.
  const calf = (ax - x) * 0.32;
  ctx.beginPath();
  ctx.moveTo(topX - 72, topY);
  ctx.bezierCurveTo(topX - 70, topY * 0.45, -48, 15, calf * 0.4 - 52, 57);
  ctx.bezierCurveTo(calf - 72, 143, ax - x - 30, length * 0.59, ax - x - 29, ay - y + 6);
  ctx.lineTo(ax - x + 30, ay - y + 6);
  ctx.bezierCurveTo(ax - x + 30, length * 0.63, calf + 78, 142, calf * 0.4 + 53, 57);
  ctx.bezierCurveTo(53, 12, topX + 67, topY * 0.55, topX + 72, topY);
  ctx.closePath();
  ctx.rotate(angle);
  finish(ctx, skin, -56, 60, 0.1);
  // The raised knee tucks into the shadow of the jersey and thigh.
  const shade = ctx.createLinearGradient(0, topY, 0, length * 0.48);
  shade.addColorStop(0, "#1b1026a6");
  shade.addColorStop(
    0.4,
    "rgba(45,20,38," + String(0.09 + (0.23 * pose.joints.pedal[1]) / 450) + ")",
  );
  shade.addColorStop(1, "#461e2300");
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.scale(1, length / 440);
  ctx.beginPath();
  ctx.moveTo(-19, 42);
  ctx.bezierCurveTo(-66, 104, -43, 193, -21, 225);
  ctx.bezierCurveTo(-24, 173, 14, 103, -19, 42);
  ctx.fillStyle = "#ffdaab24";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, 53);
  ctx.bezierCurveTo(58, 86, 40, 153, 4, 225);
  ctx.quadraticCurveTo(28, 116, 10, 53);
  ctx.fillStyle = "#28142520";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-44, 259);
  ctx.quadraticCurveTo(0, 271, 44, 259);
  ctx.bezierCurveTo(38, 327, 26, 372, 39, 465);
  ctx.lineTo(-36, 465);
  ctx.quadraticCurveTo(-33, 398, -44, 259);
  ctx.closePath();
  finish(ctx, "#f6f0e9", -45, 46);
  for (const h of [265, 274, 283]) {
    ctx.beginPath();
    ctx.moveTo(-43, h);
    ctx.quadraticCurveTo(0, h + 12, 43, h);
    ctx.strokeStyle = "#43324965";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

function shoe(ctx: Ctx, { heel: [x, y], toe: [tx, ty], pedal: [px, py] }: Stroke): void {
  ctx.save();
  ctx.translate(x, y);
  const toe = tx - x,
    slope = ty - y;
  // The heel is closest to the chase camera. Let the toe pitch around
  // the spindle without tilting the entire heel cup into a sideways bar.
  ctx.beginPath();
  ctx.moveTo(-42, 6);
  ctx.quadraticCurveTo(-50, -24, -22, -46);
  ctx.lineTo(31, -46);
  ctx.bezierCurveTo(59, -28, toe + 45, slope - 43, toe + 44, slope + 10);
  ctx.quadraticCurveTo(toe + 43, slope + 30, px - x + 8, py - y - 6);
  ctx.lineTo(20, 31);
  ctx.quadraticCurveTo(-46, 40, -42, 6);
  ctx.closePath();
  finish(ctx, "#efe8df", -46, 87);
  ctx.beginPath();
  ctx.moveTo(-41, 12);
  ctx.quadraticCurveTo(-10, 28, 31, 13);
  ctx.quadraticCurveTo(px - x + 12, py - y - 18, px - x + 35, py - y - 14);
  ctx.lineTo(px - x + 28, py - y + 3);
  ctx.lineTo(23, 34);
  ctx.quadraticCurveTo(-33, 41, -41, 12);
  ctx.fillStyle = "#1a1722";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-41, -26);
  ctx.quadraticCurveTo(-7, -9, 37, -26);
  ctx.lineTo(34, 8);
  ctx.quadraticCurveTo(-4, 29, -41, 8);
  ctx.closePath();
  finish(ctx, "#fff9ef", -39, 37);
  ctx.fillStyle = "#373245";
  ctx.fillRect(-17, -6, 28, 7);
  ctx.restore();
}

function thigh(ctx: Ctx, { hip: [x, y], knee: [kx, ky] }: Stroke, kit: RiderKit): void {
  const dx = kx - x,
    dy = ky - y;
  const hem = dy * 0.78;
  const off = dx * 0.78;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-73, -43);
  ctx.bezierCurveTo(-91, 54, off - 81, hem * 0.78, off - 73, hem);
  ctx.quadraticCurveTo(off, hem + 20, off + 73, hem);
  ctx.bezierCurveTo(off + 80, hem * 0.67, 89, 38, 73, -47);
  ctx.closePath();
  finish(ctx, kit.shorts, -90, off + 74, 0.29);
  ctx.beginPath();
  ctx.moveTo(off - 73, hem);
  ctx.quadraticCurveTo(off, hem + 20, off + 73, hem);
  ctx.lineTo(off + 74, hem - 20);
  ctx.quadraticCurveTo(off, hem, off - 75, hem - 20);
  ctx.closePath();
  ctx.fillStyle = "#100e2066";
  ctx.fill();
  ctx.strokeStyle = "#fff4db4a";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
}

export function leg(ctx: Ctx, kit: RiderKit, pose: Stroke): void {
  ctx.beginPath();
  ctx.moveTo(...point(bike.bottom, pose.side * 68));
  ctx.lineTo(...pose.crank);
  ctx.lineTo(...pose.pedal);
  ctx.strokeStyle = "#191520";
  ctx.lineWidth = 21;
  ctx.stroke();
  lowerLeg(ctx, pose, kit.skin);
  shoe(ctx, pose);
  thigh(ctx, pose, kit);
}

export function bibShorts(ctx: Ctx, color: string, phase: number): void {
  ctx.save();
  ctx.translate(43, -1010);
  ctx.beginPath();
  ctx.moveTo(-137, -150);
  ctx.quadraticCurveTo(-167, -72, -149, 2 - phase * 8);
  ctx.bezierCurveTo(-116, 41 - phase * 9, -50, 35, 0, 29);
  ctx.bezierCurveTo(56, 40, 121, 40 + phase * 9, 149, 4 + phase * 8);
  ctx.quadraticCurveTo(166, -58, 137, -148);
  ctx.closePath();
  finish(ctx, color, -156, 152, 0.36);
  const shadow = ctx.createLinearGradient(0, -125, 0, 40);
  shadow.addColorStop(0, "#09061885");
  shadow.addColorStop(0.65, "#08041b00");
  shadow.addColorStop(1, "#0d071b90");
  ctx.fillStyle = shadow;
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 98, -131);
    ctx.quadraticCurveTo(side * 119, -58, side * 99, 21);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#fff6ea26";
    ctx.stroke();
  }
  ctx.restore();
}

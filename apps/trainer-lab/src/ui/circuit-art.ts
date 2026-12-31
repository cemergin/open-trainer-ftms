import { riderLight, roadLight, edgeFalloff } from "./lens-light";
import { cornerLean, tyreContacts, wheelSpan, wheelRotation } from "./bike-motion";
import { racingShadow } from "./racing-shadows";
import { railBird } from "./course-birds";
import { atmospheric } from "./aerial-perspective";
import { balustrade, portal, gateShadow, gateDistance } from "./track-architecture";
import { waterfront } from "./waterfront";
import { circuitMeters, racingLine, pickupSpacing, rivalGap, rivals } from "../arcade";
import { rivalKits, type RiderKit } from "../rider-kit";
import { drawSkyline, lightPosition } from "./skyline";
import { glimmer } from "./glimmer";
import { cameo } from "./cameos";
import type { City } from "./circuit-map";
import { startAngle } from "./rider-geometry";
import { riderHalo } from "./rider-halo";
import { cyclist } from "./cyclist";
import { roads, projection, drawRoad, roadside, type View, type Paint } from "./road";
import {
  cameraDepth,
  crownHeight,
  riderScale,
  skyMargin,
  skyWidth,
  sceneWidth as W,
} from "./scene-scale";
const resolution = 4;
const H = 216,
  horizon = 97;
const ink = "#191539",
  light = "#fff8ce",
  cyan = "#5ceeff",
  pink = "#ff6096";

function noise(i: number): number {
  const n = Math.sin(i * 641.73) * 14351;
  return n - Math.floor(n);
}

export interface Frame {
  meters: number;
  elapsed: number;
  speedKph?: number;
  ambient?: number;
  city: City;
  still: boolean;
  phase: number;
  kit: RiderKit;
  pedalReach?: number;
  boost: boolean;
  pickupAge?: number;
}

export function createScene(canvas: HTMLCanvasElement): (frame: Frame) => void {
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return () => undefined;
  const ctx = context;
  canvas.width = W * resolution;
  canvas.height = H * resolution;
  ctx.scale(resolution, resolution);
  ctx.imageSmoothingEnabled = false;
  const snap = (v: number): number => Math.round(v * resolution) / resolution;
  const rect = (x: number, y: number, w: number, h: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.fillRect(
      snap(x),
      snap(y),
      Math.max(1 / resolution, snap(x + w) - snap(x)),
      Math.max(1 / resolution, snap(y + h) - snap(y)),
    );
  };
  const palm = (x: number, y: number, s: number): void => {
    for (let i = 0; i < 22; i++)
      rect(x + Math.sin(i / 8) * s * 2, y - i * 2 * s, 2 * s, 2 * s, ink);
    for (const side of [-1, 1])
      for (let k = 0; k < 4; k++)
        for (let i = 0; i < 15; i++) {
          const a = x + s + side * i * s * (0.5 + k * 0.36);
          const b = y + s * (-42 - i * (2.8 - k * 0.83) + i * i * (0.13 - k * 0.012));
          rect(a, b, s * 2, s * (i % 3 === 0 ? 4 : 2.5), ink);
        }
  };
  function miami(): void {
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    ["#392679", "#9f51bd", "#ff7899", "#ffc574", "#fff195"].forEach((c, i) =>
      sky.addColorStop(i / 4, c),
    );
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);
    for (let i = 1; i < 70; i++) rect(noise(i) * W, noise(i + 10) * 38, 1, 1, "#f5bdff");
    for (let y = -34; y <= 34; y++) {
      if (y > 0 && y % 5 === 0) continue;
      const half = Math.floor(Math.sqrt(1156 - y * y));
      rect(lightPosition("Miami") - half, 55 + y, 2 * half, 1, y > 14 ? "#ffd55e" : "#fff89a");
    }
    for (let i = 0; i < 32; i++)
      rect(noise(i + 15) * W, 28 + noise(i + 4) * 41, 6 + noise(i) * 54, 1 + (i % 2), "#ffcba87a");

    // Distant islands, beach towers and their reflections in Biscayne Bay.
    for (let i = 0; i < 76; i++) {
      const x = i * 7;
      const h = noise(i + 80) * 18 + 3;
      rect(x, 81 - h, 8, h, "#c05f97");
    }
    for (let i = 0; i < 42; i++) {
      const x = i < 20 ? i * 10 : 135 + i * 9;
      const h = 8 + noise(i + 12) * (i < 20 ? 45 : 26);
      const y = 81 - h;
      const wall = i % 3 ? "#4e2777" : "#763575";
      rect(x, y, 12, h, wall);
      rect(x + 1, y - 2, 8, 2, wall);
      rect(x + 10, y, 2, h, "#ec688c");
      if (i % 3 === 0) {
        rect(x + 6, y - 9, 1, 8, ink);
        rect(x + 6, y - 10, 1, 1, pink);
      }
      rect(x, y, 10, 0.5, "#ffad9e");
      rect(x + 8.5, y, 1.5, h, "#2b174e86");
      rect(x + 1, y - 2, 6, 0.44, "#ffad9e");
      rect(x + 2, y - 3.5, 3, 1.5, wall);
      rect(x + 10, y, 0.5, h, "#ffad8e");
      for (let j = 2; j < h; j += 4) {
        rect(x + 1, y + j, 8, 1.5, "#341f62");
        rect(x + 9.55, y + j, 2.45, 1.5, "#a1497a");
        if (i % 3 === 0) {
          rect(x - 0.5, y + j + 1.6, 10.5, 0.6, "#eb85ac");
          rect(x - 0.5, y + j + 2.2, 10.5, 0.7, "#30194e");
        }
        for (let k = 0; k < 4; k++)
          if (noise(i * 29 + j + k) > 0.34)
            rect(x + 1 + k * 2, y + j, 1.5, 1, (i + j + k) % 4 ? "#ce83db" : cyan);
      }
    }
    rect(0, 81, 480, 16, "#4183b5");
    for (let i = 0; i < 236; i++)
      rect(
        noise(i + 9) * W,
        81 + noise(i) * 16,
        1 + noise(i + 5) * 16,
        1,
        i % 2 ? "#8cd5db" : "#7751b0",
      );
    for (let i = 0; i < 50; i++)
      rect(
        273 + noise(i) * 37,
        81 + noise(i + 46) * 16,
        noise(i + 3) * 17,
        1,
        i % 2 ? light : "#ff9d77",
      );
    for (const x of [55, 351]) {
      rect(x, 86, 62, 2, "#ffb079");
      rect(x + 6, 84, 46, 2, ink);
      for (let j = 0; j < 4; j++) palm(x + 12 + j * 10, 85, 0.19 + noise(j) * 0.27);
    }
  }
  // Cache only the current skyline on a separate canvas. Restoring it with
  // drawImage avoids a CPU pixel readback on each city change.
  const backdrop = document.createElement("canvas");
  backdrop.width = canvas.width;
  backdrop.height = horizon * resolution;
  const cache = backdrop.getContext("2d");
  let lastCity: City | undefined;
  function background(frame: Frame, { camera }: View): void {
    if (!cache || lastCity !== frame.city) {
      if (frame.city === "Miami") miami();
      else drawSkyline(ctx, frame.city);
      lastCity = frame.city;
      cache?.drawImage(canvas, 0, 0);
    }
    // Overscan on both sides keeps the skyline continuous through a bend.
    const pan = snap(camera.skyline);
    if (cache) ctx.drawImage(backdrop, pan - skyMargin, 0, skyWidth, horizon);
    const quay: Paint = (x, y, w, h, c) => rect(x + camera.quay, y, w, h, c);
    waterfront(quay, roads[frame.city], frame.city === "Miami" ? 81 : 78, 4);
    if (frame.still) return;
    const time = frame.ambient ?? frame.elapsed;
    const sky: Paint = (x, y, w, h, c) => rect((x * skyWidth) / W + pan - skyMargin, y, w, h, c);
    glimmer(sky, time, frame.city);
    cameo(sky, frame.city, time);
  }
  function gems(frame: Frame, { project }: View): void {
    const next = Math.floor(frame.meters / pickupSpacing) + 1;
    for (let offset = 3; offset >= 0; offset--) {
      const i = next + offset;

      const ahead = i * pickupSpacing - frame.meters;
      const [x, y, s] = project(ahead, racingLine(i * pickupSpacing));
      if ((i * pickupSpacing) % circuitMeters === 0) {
        for (let row = 0; row < 2; row++) {
          const [cx, cy, scale] = project(ahead - row * 0.72, 0);
          const [, near] = project(ahead - (row + 1) * 0.72, 0);
          const tile = (scale * 182) / cameraDepth / 12;
          for (let j = -12; j < 12; j++)
            rect(cx + j * tile, cy, tile, near - cy, (j + row) % 2 ? light : ink);
        }
      }
      const t = frame.still ? 0 : frame.elapsed * 3 + i;
      // Lift the final diamond clear of the moving helmet. The road
      // shadow stays on the actual pickup point as the icon rises.
      const approach = Math.max(0, 1 - ahead / 18);
      const lift = approach * approach * (3 - 2 * approach);
      const height = y - (9 + Math.sin(t) + (crownHeight + 6) * lift) * s;
      const width = 0.76 + Math.cos(t * 1.6) * 0.24;
      if (lift > 0) {
        for (const side of [-1, 1]) {
          const offset = side * s * 15;
          rect(x + offset - 2 * s, y - 2 * s, 4 * s, s, "#ffcd6180");
          rect(x + offset - s, y - 3 * s, 2 * s, s, light);
        }
      }
      rect(x - 5 * s, y, 10 * s, s, "#10132a88");
      for (let j = -6; j <= 6; j++) {
        const w = (7 - Math.abs(j)) * s * width;
        rect(x - w, height + j * s, 2 * w, s, "#b23554");
        rect(x - w * 0.82, height + (j - 0.5) * s, 1.64 * w, s, j < 0 ? "#ffe885" : "#ff9e35");
        rect(x - w * 0.8, height + (j - 0.5) * s, w * 0.8, s, j < 0 ? light : "#ffde4e");
      }
      rect(x - 2 * s, height - 3 * s, s, 4 * s, "white");
      if (Math.cos(t) > 0.8) {
        rect(x + 2 * s, height - 5 * s, s, 5 * s, light);
        rect(x, height - 3 * s, 5 * s, s, light);
      }
    }
  }

  function racer(
    view: View,
    ahead: number,
    lane: number,
    kit: RiderKit,
    phase: number,
    pedalReach: number | undefined,
    speedKph: number,
    haloTime?: number,
  ): void {
    const [x, y, depth] = view.project(ahead, lane);
    const size = depth * riderScale;
    // The tyre stays planted as the shoulders move through each bend.
    const lean = cornerLean(view, ahead, speedKph);
    const pigment = riderLight(atmospheric(rect, ahead), view, ahead, lane);
    const bike: Paint = (u, v, w, h, c) => {
      const rise = ((u - x) * wheelSpan.rise) / wheelSpan.x;
      const height = Math.max(0, y - v - rise);
      pigment(u + height * lean, v, w, h, c);
    };
    racingShadow(rect, view, ahead, lane, phase);
    if (haloTime !== undefined) riderHalo(rect, x, y, size, haloTime);
    tyreContacts(rect, x, y, size, view.track.surface === "night");
    const angle = wheelRotation(view.meters + ahead);
    cyclist(bike, x, y, size, kit, phase, pedalReach, angle, {
      side: view.sun.lateral < 0 ? 1 : -1,
      cool: view.track.surface === "night",
    });
  }

  let lastBib = 0;
  let kits: RiderKit[] = [];
  function objects(frame: Frame, view: View): void {
    if (frame.kit.number !== lastBib) {
      lastBib = frame.kit.number;
      kits = rivalKits(lastBib);
    }
    gems(frame, view);
    const others = rivals
      .map((_, i) => {
        const gap = rivalGap(i, frame.elapsed, frame.meters);
        const ahead = ((((gap + 10) % circuitMeters) + circuitMeters) % circuitMeters) - 10;
        return { ahead, i };
      })
      .sort((a, b) => b.ahead - a.ahead);
    for (const { ahead, i } of others) {
      const kit = kits[i];
      if (!kit || ahead > 130 || ahead < -2) continue;
      const angle = startAngle + i * 2.4 + (frame.still ? 0 : frame.elapsed * (7.6 + i * 0.24));
      const line = [-1, 1, -0.26, -0.8, 0.75][i] ?? 0;
      // Move to the shoulder for a pass, leaving room for the player's bike.
      const passing = Math.max(0, 1 - Math.abs(ahead) / 12);
      const lane = line + (Math.sign(line) * 1.18 - line) * passing * passing;
      racer(
        view,
        ahead,
        lane,
        kit,
        Math.sin(angle),
        Math.cos(angle),
        frame.still ? 0 : (rivals[i] ?? 0),
      );
    }
    const lane = racingLine(frame.meters);
    const [x, y, s] = view.project(0, lane);
    if (frame.boost && !frame.still) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const tail = (frame.meters * 2 + i * 7) % 32;
          const offset = (7 + i * 0.8 + tail * 0.1) * side * s;
          const px = x + offset + 3 * s;
          const py = y - 10 * s + tail;
          const color = i % 3 ? cyan : light;
          for (const [k, alpha] of ["55", "99", "dd"].entries())
            rect(px + side * k * 0.75, py + k * 2, 0.85, 2, color + alpha);
        }
      }
    }
    racer(
      view,
      0,
      lane,
      frame.kit,
      frame.phase,
      frame.pedalReach,
      frame.still ? 0 : (frame.speedKph ?? 0),
      frame.still ? 0 : (frame.ambient ?? frame.elapsed),
    );
    if (
      frame.pickupAge !== undefined &&
      !frame.still &&
      frame.pickupAge >= 0 &&
      frame.pickupAge < 0.55
    ) {
      const t = frame.pickupAge / 0.55;
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        const r = s * (6 + t * 10);
        const px = x + s * 4 + Math.cos(a) * r;
        const py = y - (crownHeight + 9 + t * 10) * s + Math.sin(a) * r;
        const length = 4 * (1 - t);
        rect(px - length, py, length * 2, 1, "#ffee80");
        rect(px, py - length, 1, length * 2, light);
      }
    }
  }
  return (frame) => {
    const view = projection(frame.city, frame.meters, frame.still, frame.speedKph);
    background(frame, view);
    const time = frame.still ? 0 : (frame.ambient ?? frame.elapsed);
    drawRoad(rect, view, time);
    roadLight(ctx, view);
    const gate = gateDistance(frame.meters);
    if (gate > -3.6 && gate < 110) gateShadow(rect, view, gate);
    roadside(rect, view, frame.city, time);
    balustrade(rect, view);
    if (gate < 110) {
      ctx.globalAlpha = Math.min(1, (110 - gate) / 40);
      portal(atmospheric(rect, gate), view, gate);
      ctx.globalAlpha = 1;
    }
    if (view.track.surface === "coast") railBird(rect, view, frame.still);
    edgeFalloff(ctx);
    objects(frame, view);
  };
}

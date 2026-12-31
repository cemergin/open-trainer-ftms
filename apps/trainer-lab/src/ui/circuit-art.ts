import { circuitMeters, racingLine, pickupSpacing, rivalGap, rivals } from "../arcade";
import { rivalKits, type RiderKit } from "../rider-kit";
import { drawSkyline } from "./skyline";
import { cameo } from "./cameos";
import type { City } from "./circuit-map";
import { cyclist } from "./cyclist";
import { projection, drawRoad, roadside, type View, type Paint } from "./road";

const resolution = 4;
const W = 480,
  H = 216,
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
      rect(295 - half, 55 + y, 2 * half, 1, y > 14 ? "#ffd55e" : "#fff89a");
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
      for (let j = 2; j < h; j += 4) {
        rect(x + 1, y + j, 8, 1.5, "#341f62");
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
  function background(frame: Frame): void {
    if (!cache || lastCity !== frame.city) {
      if (frame.city === "Miami") miami();
      else drawSkyline(ctx, frame.city);
      lastCity = frame.city;
      cache?.drawImage(canvas, 0, 0);
    } else ctx.drawImage(backdrop, 0, 0, W, horizon);
    if (frame.still) return;
    for (let i = 0; i < 25; i++) {
      const x = (noise(i) * W + frame.elapsed * 3) % W;
      rect(x, 83 + noise(i + 5) * 13, 5, 1, "#fffacd88");
    }
    cameo(rect, frame.city, frame.elapsed);
  }
  function gems(frame: Frame, { project }: View): void {
    const next = Math.ceil(frame.meters / pickupSpacing);
    for (let offset = 3; offset >= 0; offset--) {
      const i = next + offset;
      if (i === 0) continue;
      const ahead = i * pickupSpacing - frame.meters;
      const [x, y, s] = project(ahead, racingLine(i * pickupSpacing));
      if ((i * pickupSpacing) % circuitMeters === 0) {
        const [cx] = project(ahead, 0);
        for (let j = -10; j < 10; j++)
          for (let row = 0; row < 2; row++)
            rect(cx + j * 6 * s, y + row * 4 * s, 6 * s, 4 * s, (j + row) % 2 ? light : ink);
      }
      const t = frame.still ? 0 : frame.elapsed * 3 + i;
      const height = y - (9 + Math.sin(t)) * s;
      const width = 0.76 + Math.cos(t * 1.6) * 0.24;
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
    pedalReach?: number,
  ): void {
    const [x, y, size] = view.project(ahead, lane);
    // The tyre stays planted as the shoulders move through each bend.
    const lean = (view.project(ahead + 4, lane)[0] - x) / 350;
    const bike: Paint = (u, v, w, h, c) => rect(u + (y - v) * lean, v, w, h, c);
    for (let layer = 0; layer < 3; layer++) {
      const half = (10 - layer * 2.5) * size;
      rect(x - half, y - (layer + 1) * size, half * 2, (3 + layer) * size, "#110f2c45");
    }
    cyclist(bike, x, y, size * 1.13, kit, phase, pedalReach);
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
      const angle = frame.elapsed * 8 + i;
      racer(
        view,
        ahead,
        [-1, 1, 0, -1, 1][i] ?? 0,
        kit,
        frame.still ? 0 : Math.sin(angle),
        frame.still ? 1 : Math.cos(angle),
      );
    }
    const lane = racingLine(frame.meters);
    const [x, y, s] = view.project(0, lane);
    if (frame.boost && !frame.still) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const tail = (frame.meters * 2 + i * 7) % 32;
          const offset = (6 + i * 1.1) * side * s;
          rect(x + offset, y - 11 * s + tail, i % 2 ? 1 : 1.5, 3 + i * 2, i % 3 ? cyan : light);
        }
      }
    }
    racer(view, 0, lane, frame.kit, frame.phase, frame.pedalReach);
    if (
      frame.pickupAge !== undefined &&
      !frame.still &&
      frame.pickupAge >= 0 &&
      frame.pickupAge < 0.55
    ) {
      const t = frame.pickupAge / 0.55;
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        const r = s * (8 + t * 13);
        const px = x + Math.cos(a) * r;
        const py = y - (14 + t * 7) * s + Math.sin(a) * r;
        const length = 4 * (1 - t);
        rect(px - length, py, length * 2, 1, "#ffee80");
        rect(px, py - length, 1, length * 2, light);
      }
    }
  }
  return (frame) => {
    background(frame);
    const view = projection(frame.city, frame.meters);
    drawRoad(rect, view);
    roadside(rect, view, frame.city);
    objects(frame, view);
  };
}

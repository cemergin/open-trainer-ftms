import { circuitMeters, racingLine, pickupSpacing, rivalGap, rivals } from "../arcade";
import { drawSkyline } from "./skyline";
import { cameo } from "./cameos";
import type { City } from "./circuit-map";
import { cyclist } from "./cyclist";

const resolution = 2;
const W = 480,
  H = 216,
  horizon = 97;
const ink = "#191539",
  light = "#fff8ce",
  cyan = "#5ceeff",
  pink = "#ff6096";
const jerseys = [pink, cyan, "#ffa647", "#b28aff", "#fc6971"];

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
  top: boolean;
  boost: boolean;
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
  const stripe = (x: number, y: number, w: number, h: number, c: string): void => {
    for (let i = 0; i < h; i++) rect(x + (w * i) / h, y + i, 2, 1, c);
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
  function road(frame: Frame): void {
    const { top, meters } = frame;
    if (!top) background(frame);
    const start = top ? 0 : horizon;
    for (let y = start; y < H; y += 1 / resolution) {
      const scale = top ? 1 : (y - horizon + 2) / 100;
      const ahead = top ? (172 - y) / 4 : 12 / scale - 12;
      const center = centerAt(meters, ahead, top);
      const half = scale * (top ? 82 : 182);
      const block = Math.floor((meters + ahead) / 3);
      if ((frame.city === "Miami" || frame.city === "Los Angeles") && !top) {
        rect(
          0,
          y,
          W,
          1,
          y < 109 ? "#4696bb" : y < 113 ? "#ffd6a7" : block % 2 ? "#f5988a" : "#e88d89",
        );
        if (y === 104 || y === 108) rect(0, y, W, 1, "#b2eeee");
      } else {
        rect(0, y, W, 1, block % 2 ? "#272452" : "#302056");
        if (block % 4 === 0) rect(0, y, W, 1, "#513887");
      }
      rect(center - half - 24 * scale, y, 2 * half + 48 * scale, 1, "#342651");
      rect(center - half - 10 * scale, y, 2 * half + 20 * scale, 1, block % 2 ? pink : light);
      rect(center - half, y, 2 * half, 1, block % 2 ? "#392e57" : "#3e325b");
      for (const side of [-1, 1]) {
        rect(center + side * (half - 8 * scale), y, scale * 0.8, 1, "#8676a6");
        if (block % 4 === 0) rect(center + side * (half + 15 * scale), y, 3 * scale, 1, cyan);
        rect(center + side * (half - 4 * scale), y, 2 * scale, 1, "#a591bc");
        if (block % 3 === 0) rect(center + (side * half) / 3, y, 3 * scale, 1, "#d4c6e3");
      }
    }
  }
  function scenery(frame: Frame): void {
    const { top, meters } = frame;
    if (top) {
      for (let i = 0; i < 6; i++) {
        const y = i * 62 + ((meters * 4) % 62) - 62;
        const middle = centerAt(meters, (172 - y) / 4, true);
        for (const side of [-1, 1]) {
          const x = side < 0 ? middle - 219 : middle + 111;
          rect(x, y, 108, 55, ink);
          rect(x + 2, y + 2, 104, 43, "#975584");
          rect(x + 4, y + 4, 100, 40, "#563863");
          rect(x + 10, y + 12, 20, 16, "#322449");
          rect(x + 10, y + 10, 20, 13, "#87618e");
          rect(x + 35, y + 6, 54, 2, side < 0 ? pink : cyan);
          for (let j = 0; j < 9; j++) rect(x + 6 + j * 11, y + 48, 7, 2, j % 3 === 0 ? cyan : pink);
        }
      }
      return;
    }
    for (let i = 10; i >= 0; i--) {
      const ahead = (i + 1) * 10 - (meters % 10) - 5;
      const s = 12 / (12 + ahead);
      const y = horizon + 100 * s;
      const center = centerAt(meters, ahead, false);
      for (const side of [-1, 1]) {
        const x = center + side * 226 * s;
        if (x < -44 || x > W + 44) continue;
        if (
          (Math.floor(meters / 10) + i) % 3 !== 1 &&
          (frame.city === "Miami" || frame.city === "Los Angeles")
        )
          palm(x, y, s * 1.55);
        else if ((i + Math.floor(meters / 10)) % 3 !== 1) {
          const color =
            frame.city === "Tokyo"
              ? pink
              : frame.city === "Istanbul" || frame.city === "Bangkok"
                ? "#ffc679"
                : cyan;
          rect(x - 9 * s, y - 48 * s, 18 * s, 48 * s, ink);
          rect(x - 7 * s, y - 45 * s, 14 * s, 40 * s, color);
          rect(x - 5 * s, y - 43 * s, 10 * s, 36 * s, "#33215d");
          for (let j = 0; j < 5; j++) rect(x - 3 * s, y - (39 - j * 6) * s, 6 * s, 2 * s, color);
        } else {
          rect(x, y - 70 * s, 3 * s, 70 * s, ink);
          rect(x - (side > 0 ? 25 : 0) * s, y - 70 * s, 28 * s, 4 * s, ink);
          rect(x - (side > 0 ? 24 : -7) * s, y - 66 * s, 18 * s, 2 * s, cyan);
          rect(x - 10 * s, y - 35 * s, 22 * s, 16 * s, ink);
          for (const d of [-4, 4])
            stripe(x + (d - side * 3) * s, y - 33 * s, side * 6 * s, 6 * s, light);
          for (const d of [-4, 4])
            stripe(x + (d + side * 3) * s, y - 27 * s, -side * 6 * s, 6 * s, light);
        }
      }
    }
  }
  function project(frame: Frame, ahead: number, lane: number): [number, number, number] {
    const s = frame.top ? 1 : 12 / (12 + ahead);
    const y = frame.top ? 172 - ahead * 4 : horizon + 100 * s;
    return [
      centerAt(frame.meters, ahead, frame.top) + lane * s * (frame.top ? 54 : 119),
      y,
      frame.top ? 1.6 : 2.4 * s,
    ];
  }
  function objects(frame: Frame): void {
    const next = Math.ceil(frame.meters / pickupSpacing);
    for (let offset = 3; offset >= 0; offset--) {
      const i = next + offset;
      if (i === 0) continue;
      const ahead = i * pickupSpacing - frame.meters;
      const [x, y, s] = project(frame, ahead, racingLine(i * pickupSpacing));
      if ((i * pickupSpacing) % circuitMeters === 0) {
        const [cx] = project(frame, ahead, 0);
        for (let j = -10; j < 10; j++)
          for (let row = 0; row < 2; row++)
            rect(cx + j * 6 * s, y + row * 4 * s, 6 * s, 4 * s, (j + row) % 2 ? light : ink);
      }
      for (let j = -5; j <= 5; j++) {
        const w = (6 - Math.abs(j)) * s;
        rect(x - w, y + (j - 8) * s, 2 * w, s, "#fd8b46");
        rect(x - w * 0.73, y + (j - 9) * s, w * 1.46, s, "#ffe958");
      }
      rect(x - s, y - 11 * s, 2 * s, 5 * s, light);
    }
    rivals.forEach((_, i) => {
      const gap = rivalGap(i, frame.elapsed, frame.meters);
      const ahead = ((((gap + 10) % circuitMeters) + circuitMeters) % circuitMeters) - 10;
      if (ahead > 130 || (!frame.top && ahead < -2)) return;
      const [x, y, s] = project(frame, ahead, [-1, 1, 0, -1, 1][i] ?? 0);
      cyclist(
        rect,
        x,
        y,
        s,
        jerseys[i] ?? pink,
        frame.still ? 0 : Math.sin(frame.elapsed * 8 + i),
        frame.top,
      );
    });
    const [x, y, s] = project(frame, 0, racingLine(frame.meters));
    if (frame.boost)
      for (const d of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const trail = frame.still ? 0 : (frame.meters * 3 + i * 11) % 26;
          rect(x + (6 + i * 2) * d * s, y - 11 * s + trail, 2, 11 + i * 3, i === 1 ? light : cyan);
        }
    cyclist(rect, x, y, s, "#c9ff43", frame.phase, frame.top);
  }
  return (frame) => {
    road(frame);
    scenery(frame);
    objects(frame);
  };
}

function centerAt(meters: number, ahead: number, top: boolean): number {
  const bend = Math.sin(meters / 46 + 0.6);
  return (
    W / 2 +
    (top
      ? 60 * (Math.sin((meters + ahead) / 44) - Math.sin(meters / 44))
      : bend * 120 * (ahead / (ahead + 18)) ** 2)
  );
}

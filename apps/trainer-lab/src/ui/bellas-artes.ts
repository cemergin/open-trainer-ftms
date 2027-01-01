import type { Paint } from "./road";
import { ink, cream, gold, disk, line, offset } from "./street-ink";

const marble = "#ffe5bf",
  shade = "#bd827f",
  bronze = "#713955",
  terracotta = "#d34227",
  amber = "#ff8828";

// Glazed tile courses go from deep copper to yellow at the crown.
// The ribs follow meridians rather than parallel stripes.
function cupola(p: Paint, x: number, y: number, r: number, h: number): void {
  const roof = offset(p, x, y);
  for (let i = 0; i < h * 2; i++) {
    const u = i / (2 * h),
      w = r * Math.sqrt(1 - (1 - u) ** 2) + 0.5;
    const top = -h + i * 0.5;
    roof(-w - 0.5, top, 2 * w + 1, 0.5, ink);
    roof(-w, top, 2 * w, 0.5, terracotta);
    roof(-w, top, w * 1.58, 0.5, u < 0.35 ? gold : amber);
    roof(-w * 0.85, top, w * 0.55, 0.5, u < 0.55 ? cream : gold);
    for (const s of [-0.8, -0.4, 0, 0.4, 0.8]) {
      roof(s * w, top, 0.5, 0.5, bronze);
      if (i % 5 === 1) roof(s * w + 0.5, top, 0.5, 0.5, cream);
    }
    if (i % 4 === 0) roof(-w, top, 2 * w, 0.5, "#982a423b");
  }
  roof(-r - 1, 0, 2 * r + 2, 2, bronze);
  roof(-r, 0, 2 * r, 0.5, cream);
  roof(-r, 1.5, 2 * r, 4, marble);
  for (let j = -r + 1; j < r; j += 2.5) roof(j, 2, 1, 2, shade);
}

function wings(p: Paint): void {
  for (const side of [-1, 1]) {
    const wing = offset(p, side * 31, 0);
    cupola(wing, 0, 46, 7, 8);
    wing(-0.5, 34, 1, 5, ink);
    wing(-11, 49, 22, 26, bronze);
    wing(-10, 50, 20, 24, marble);
    wing(-10, 52, 20, 2, shade);
    for (const x of [-7, -2, 3]) {
      wing(x, 56, 4, 12, shade);
      wing(x + 0.5, 56, 3, 11, ink);
      wing(x + 1, 57, 1, 9, bronze);
      wing(x + 0.5, 59, 3, 0.5, gold);
      wing(x + 0.5, 62, 3, 0.5, shade);
      wing(x - 1, 54, 0.5, 15, cream);
      wing(x - 1, 54, 5, 0.75, cream);
    }
    for (let i = 0; i < 3; i++) wing(-11, 68 + i * 2, 22, 1, shade);
    wing(-10, 48, 20, 1, cream);
  }
}

export function bellasArtes(p: Paint): void {
  const facade = offset(p, 410, 0);
  wings(facade);
  cupola(facade, 0, 40, 17, 19);
  facade(-3, 18, 6, 4, ink);
  facade(-2, 18, 4, 3, amber);
  for (const x of [-2, 0, 2]) facade(x, 17, 0.5, 4, cream);
  disk(facade, 0, 16.5, 3, 1.25, bronze);
  facade(-0.5, 11, 1, 6, ink);
  facade(0, 11, 0.5, 5, gold);
  for (const s of [-1, 1]) line(facade, 0, 15, 2 * s, 13, 1, gold);
  facade(-22, 45, 44, 30, shade);
  facade(-21, 44, 42, 29, marble);
  // Sculptural pediment and the great arched window above three doors.
  for (let i = 0; i < 12; i++) {
    const w = 1.9 * i + 1;
    facade(-w, 39 + i * 0.5, w * 2, 0.5, i % 3 ? marble : shade);
  }
  for (const side of [-1, 1]) {
    const x = side * 18;
    disk(facade, x, 43, 2, 2, bronze);
    facade(x - 1, 40, 2, 4, cream);
    for (let j = 0; j < 2; j++) {
      const col = side * (14 + j * 5);
      facade(col - 2, 46, 4, 25, shade);
      facade(col - 1.5, 46, 2, 25, cream);
      facade(col - 2.5, 46, 5, 2, marble);
      facade(col - 2.5, 48, 5, 0.5, bronze);
      facade(col - 2.5, 68, 5, 1, bronze);
    }
  }
  for (let x = -12; x < 12; x += 0.5) {
    const h = Math.sqrt(144 - x * x);
    facade(x, 58 - h, 0.5, h + 1, bronze);
    if (h > 2) facade(x, 60 - h, 0.5, h - 1, "#452a50");
    if (h > 3 && x % 2 === 0) facade(x, 61 - h, 0.5, h - 2, amber);
  }
  for (let i = 0; i < 4; i++) facade(-11 + i * 2, 58 - i * 2, 22 - i * 4, 0.5, shade);
  facade(-12, 59, 24, 1, cream);
  for (const x of [-8, 0, 8]) {
    facade(x - 3, 60, 6, 11, bronze);
    facade(x - 2, 61, 4, 10, ink);
    facade(x - 1.5, 62, 3, 2, gold);
    facade(x, 62, 0.5, 9, shade);
  }
  for (let i = 0; i < 4; i++) facade(-23 - i, 70 + i, 46 + i * 2, 0.65, i % 2 ? cream : shade);
}

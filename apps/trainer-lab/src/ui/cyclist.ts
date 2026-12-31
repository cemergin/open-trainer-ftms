import type { RiderKit } from "../rider-kit";
type Paint = (x: number, y: number, w: number, h: number, color: string) => void;

const ink = "#100e29",
  white = "#fffbe6",
  rim = "#8a8fc0",
  steel = "#4c527b",
  red = "#ff385e",
  shade = "#2a174e70",
  shine = "#ffffff88";
// Three-bit rows let number strokes render as a single horizontal run.
const digits = [
  [7, 5, 5, 5, 7],
  [2, 6, 2, 2, 7],
  [7, 1, 7, 4, 7],
  [7, 1, 7, 1, 7],
  [5, 5, 7, 1, 1],
  [7, 4, 7, 1, 7],
  [7, 4, 7, 5, 7],
  [7, 1, 3, 2, 2],
  [7, 5, 7, 5, 7],
  [7, 5, 7, 1, 7],
];

// For a split row (101), draw the left stroke separately.
const offsetByBits = [0, 2, 1, 1, 0, 2, 0, 0];
const widthByBits = [0, 1, 1, 2, 1, 1, 2, 3];
function bib(p: Paint, y: number, number: number): void {
  p(-5.5, y, 11, 8, ink);
  p(-4.75, y + 0.75, 9.5, 6.5, white);
  for (const side of [0, 1]) {
    const x = side ? 0.5 : -3.5;
    const digit = side ? number % 10 : Math.floor(number / 10);
    digits[digit]?.forEach((bits, row) => {
      if (bits === 5) p(x, y + 1.5 + row, 1, 1, ink);
      const left = offsetByBits[bits] ?? 0;
      const width = widthByBits[bits] ?? 1;
      p(x + left, y + 1.5 + row, width, 1, ink);
    });
  }
}

// Rear three-quarter view. The back wheel anchors the sprite at (0, 62).
// The front wheel sits further up the road and is slightly foreshortened.
// Outline a tapered shape one half-pixel row at a time. The highlights sit on
// the left edge so arm, jersey and leg keep a common light as the crank turns.
function taper(
  p: Paint,
  x: number,
  y: number,
  half: number,
  endX: number,
  bottom: number,
  endHalf: number,
  color: string,
): void {
  const rows = Math.max(1, Math.round((bottom - y) * 2));
  for (let i = 0; i < rows; i++) {
    const f = i / rows;
    const width = half + (endHalf - half) * f;
    const left = x + (endX - x) * f - width;
    const row = y + i / 2;
    p(left - 0.8, row, width * 2 + 1.6, 0.5, ink);
    p(left, row, width * 2, 0.5, color);
    p(left, row, Math.max(0.5, width * 0.38), 0.5, "#fff6df55");
    p(left + width * 1.35, row, width * 0.65, 0.5, shade);
  }
}

function wheel(p: Paint, phase: number, reach: number): void {
  // Gaps between spokes let the actual pavement show through.
  for (let i = 0; i < 52; i++) {
    const y = i / 2;
    const r = Math.sqrt(1 - ((y - 12.75) / 13) ** 2);
    const outer = 5.2 * r;
    const rimWidth = Math.min(outer, 1.8 / r);
    for (const side of [-1, 1]) {
      const x = side * outer;
      p(side === 1 ? x - rimWidth : x, y, rimWidth, 0.5, ink);
      if (r > 0.5) p(x * 0.82, y, 0.5, 0.5, side < 0 ? rim : steel);
      if (i > 8 && i < 14) p(x * 0.91, y, 0.5, 0.5, white);
    }
  }
  for (let spoke = 0; spoke < 4; spoke++) {
    const a = (spoke * Math.PI) / 4;
    const dx = (Math.cos(a) * reach - Math.sin(a) * phase) * 3.8;
    const dy = (Math.sin(a) * reach + Math.cos(a) * phase) * 11;
    for (let j = -10; j <= 10; j++)
      p((dx * j) / 10, 13 + (dy * j) / 10, 0.5, 1, spoke === 1 ? rim : "#14132abc");
  }
  p(-1.5, 11.5, 3, 3, ink);
  p(-1, 12, 2, 1, rim);
}

function bicycle(p: Paint, bike: string, angle: number): void {
  const phase = Math.sin(angle);
  const reach = Math.cos(angle);
  wheel((x, y, w, h, c) => p(15 + x * 0.85, 31 + y * 0.85, w * 0.85, h * 0.85, c), phase, reach);
  p(12, 25, 5, 18, ink);
  p(13, 25, 3, 16, bike);
  p(15, 34, 1, 8, shine);
  p(14, 41, 4, 2, rim);
  p(2, 29, 12, 5, ink);
  p(2, 30, 12, 3, bike);
  p(2, 31, 12, 1, shine);
  p(3, 31, 4, 17, ink);
  p(4, 31, 2, 15, bike);
  for (let i = 0; i < 5; i++) {
    p(5 + i * 1.5, 44 - i * 3, 5, 4, ink);
    p(6 + i * 1.5, 44 - i * 3, 3, 3, bike);
  }
  // Chainring, return run and jockey wheel.
  p(0, 48, 10, 3, ink);
  p(0, 50, 9, 1, rim);
  p(3, 43, 8, 8, ink);
  p(4, 44, 6, 6, steel);
  p(5, 45, 4, 4, ink);
  wheel((x, y, w, h, c) => p(x, 36 + y, w, h, c), phase, reach);
  // Split rear triangle, cassette and a contrasting seat clamp.
  for (let i = 0; i < 14; i++) {
    const left = -3.5 + i * 0.22;
    p(left, 35 + i, 2.2, 1, ink);
    p(left + 0.5, 35 + i, 0.85, 1, bike);
  }
  p(0, 34, 4, 15, ink);
  p(0, 36, 3, 12, bike);
  p(1, 37, 1, 7, shine);
  p(-2, 48, 8, 3, ink);
  p(0, 48, 4, 2, rim);
  for (let i = 0; i < 3; i++) p(1 + i, 47 + i * 0.4, 0.5, 4 - i * 0.5, steel);
  p(1.5, 48.5, 1, 1, white);
  p(3, 49, 3.5, 0.6, steel);
  p(3, 51, 3, 3, ink);
  p(4, 52, 1, 1, white);
  p(-3, 33, 10, 4, ink);
  p(-2, 34, 8, 1, rim);
  p(-1, 36, 5, 3, ink);
  p(0, 37, 3, 1, red);
}

function shoe(p: Paint, x: number, y: number, kit: RiderKit): void {
  p(x - 2.6, y - 1, 5, 3.5, ink);
  p(x - 2, y - 1, 4, 2.5, white);
  p(x + 1, y - 1.5, 4, 3.5, ink);
  p(x + 1, y - 0.8, 3.5, 1.6, white);
  p(x + 1.5, y, 1, 0.6, kit.shorts);
  p(x - 1.5, y, 2.5, 1, red);
  p(x - 1.5, y + 1.4, 4.5, 0.55, rim);
  p(x, y + 2.4, 3.5, 0.6, ink);
}

function leg(p: Paint, kit: RiderKit, lift: number, reach: number, near: boolean): void {
  const foot = (near ? 49 : 48) + 6.5 * lift - reach;
  const ankle = (near ? 8 : -4.5) + 1.8 * reach;
  const knee = (near ? 8 : -3.5) - 1.25 * lift + reach;
  const h = 38 + 3.4 * lift - reach;
  const hip = near ? 5 : -1;
  taper(p, hip, 28, 3.5, knee, h, 2.5, kit.shorts);
  p(knee - 2.5, h - 2, 5, 0.8, kit.jersey);
  p(knee - 2.5, h - 1, 5, 0.5, shine);
  p(knee - 2.5, h, 5, 1, shade);
  const calf = knee * 0.67 + ankle * 0.33;
  taper(p, knee, h, 1.8, calf, h + 3, 2.05, kit.skin);
  taper(p, calf, h + 3, 2.05, ankle, foot - 3, 1.15, kit.skin);
  taper(p, ankle, foot - 4, 1.55, ankle, foot, 1.4, white);
  p(ankle - 1.75, foot - 3.5, 3.5, 0.65, kit.jersey);
  p(ankle + 0.25, foot - 2, 0.75, 1.5, steel);
  shoe(p, ankle, foot, kit);
}

// Raglan shoulders, tucked side panels and a three-pocket hem.
function jerseyBack(body: Paint, kit: RiderKit): void {
  // A forward tuck keeps the aero jersey narrow over the waist.
  const p: Paint = (x, y, w, h, c) => body(2 + (x - 2) * 0.78, y, w * 0.78, h, c);
  const color = kit.jersey;
  taper(p, 7, 10, 4.5, 5, 14, 10, color);
  taper(p, 5, 14, 10, 3.5, 21, 8, color);
  taper(p, 3.5, 21, 8, 2, 26, 7.2, color);
  taper(p, 2, 26, 7.2, 2, 29, 8, color);
  p(1.5, 11.5, 7, 1, shade);
  p(-1, 12.5, 4, 0.5, shine);
  p(-3.5, 14, 6.5, 0.5, shine);
  for (let i = 0; i < 7; i++) {
    p(10 - i * 0.43, 12 + i, 1, 1, shade);
    p(-2 - i * 0.38, 13 + i, 0.55, 1, shade);
    p(11.5 - i * 0.45, 14 + i, 1.5, 1, "#ffffff35");
  }
  for (let i = 0; i < 3; i++) {
    p(8 - i * 0.4, 20 + i * 1.3, 2.7, 0.6, shade);
    p(8.5 - i * 0.4, 19.5 + i * 1.3, 1.8, 0.5, shine);
    p(-4 + i * 4.5, 24.5, 4, 3.4, shade);
    p(-4 + i * 4.5, 25, 3.5, 2.4, color);
    p(-4 + i * 4.5, 25, 3.5, 0.5, shine);
  }
  p(-5, 28, 14, 0.6, white);
  p(-3, 29, 5, 0.6, kit.shorts);
  p(5, 26, 2, 0.7, white);
  bib((x, y, w, h, c) => body(x + 3.4, y, w, h, c), 16, kit.number);
}

// Half-unit helmet pixels. Vents curve toward the trailing edge.
const shell = [
  "         #######      ",
  "      ###+++++++###   ",
  "    ##++****++++++##  ",
  "   #+**+++=++===+=++# ",
  "  #+*+##++===##==#==+#",
  " #+++#==#=##==#==#===#",
  " #+++#==#==#==#==#===#",
  "#++=#===#==#==#==#===#",
  "#+==#===#==#==#==#==-#",
  "#+==-==-#==#==-==-==--",
  "#==--=====--====----##",
  " #---====--------#### ",
  " #==---##########****#",
  "  ###--#+++++#---#### ",
  "    ###--###--###     ",
  "       #######        ",
];

function helmet(p: Paint, color: string, tone: string): void {
  p(5.5, 7, 8, 5, ink);
  p(6, 9, 6, 3, tone);
  p(6, 9, 6, 2, shade);
  p(13, 6, 2.5, 4.5, ink);
  p(13.5, 7, 1.5, 3, tone);
  p(14, 8.5, 0.5, 1, shade);
  const palette: Record<string, string> = { "#": ink, "*": white, "+": shine, "-": shade };
  for (const [row, line] of shell.entries()) {
    const x = 3 + line.search(/\S/) * 0.55;
    p(x, row * 0.57, line.trim().length * 0.55, 0.57, color);
    for (let i = 0; i < line.length; i++) {
      const detail = palette[line.charAt(i)];
      if (detail) p(3 + i * 0.55, row * 0.57, 0.55, 0.57, detail);
    }
  }
  p(7, 7.5, 2, 0.68, red);
  p(15, 7, 1.5, 0.8, "#8dffff");
}

function cockpit(p: Paint, kit: RiderKit): void {
  p(-3, 25, 23, 2, ink);
  p(-3, 25, 23, 0.6, rim);
  for (const side of [-1, 1]) {
    const shoulder = side < 0 ? -1 : 11;
    const elbow = side < 0 ? -5.6 : 15.7;
    const hand = side < 0 ? -3 : 18;
    const cuff = (elbow + shoulder) * 0.5;
    taper(p, elbow, 21, 1.6, hand, 25, 1.25, kit.skin);
    taper(p, cuff, 17, 1.75, elbow, 22, 1.52, kit.skin);
    taper(p, shoulder, 13, 1.85, cuff, 18.5, 2.2, kit.jersey);
    p(cuff - 2.2, 17, 4.4, 0.75, white);
    p(cuff - 2.2, 18, 4.4, 0.5, shade);
    p(hand - 2, 24, 4, 4.5, ink);
    p(hand - 1.5, 24, 3, 1.5, kit.bike);
    p(hand - 1, 26, 3, 1, steel);
    p(hand, 26, 1, 0.5, white);
    p(hand - 1, 28, 3, 2, ink);
    p(hand, 28, 0.6, 1.5, rim);
  }
}

function chase(p: Paint, kit: RiderKit, phase: number, reach: number, wheelAngle: number): void {
  leg(p, kit, -phase, -reach, false);
  bicycle(p, kit.bike, wheelAngle);
  leg(p, kit, phase, reach, true);
  taper(p, 2, 28, 5.6, 2, 31, 6.4, kit.shorts);
  taper(p, 2, 31, 6.4, 2, 34, 5, kit.shorts);
  p(-2, 33, 8, 1, shade);
  p(1, 29, 1, 4, shade);
  p(-3, 30, 1.5, 0.7, shine);
  p(6, 30, 1.5, 0.7, shine);
  // Hands stay on the hoods. Shoulders rock across the hips at cadence.
  cockpit(p, kit);
  const body: Paint = (x, y, w, h, c) =>
    p(x + phase * (29 - y) * 0.055, y + 0.35 * reach * reach, w, h, c);
  jerseyBack(body, kit);
  helmet(
    (x, y, w, h, c) => body(2.45 + x * 0.82, 1.95 + y * 0.86, w * 0.82, h * 0.86, c),
    kit.helmet,
    kit.skin,
  );
}

export function cyclist(
  rect: Paint,
  x: number,
  y: number,
  size: number,
  kit: RiderKit,
  phase: number,
  pedalReach = 0,
  wheelAngle = Math.atan2(phase, pedalReach),
): void {
  const unit = size / 2;
  const pixel: Paint = (a, b, w, h, c) =>
    rect(x + a * unit, y + (b - 62) * unit, w * unit, h * unit, c);
  if (size < 0.8) {
    pixel(-2, 34, 4, 28, ink);
    pixel(10, 34, 6, 19, ink);
    pixel(-4, 29, 13, 10, ink);
    pixel(-5, 36, 5, 13 - phase * 6, kit.shorts);
    pixel(7, 36, 5, 13 + phase * 6, kit.shorts);
    pixel(-5, 49 - phase * 6, 5, 3, white);
    pixel(7, 49 + phase * 6, 5, 3, white);
    pixel(-6, 13, 23, 13, ink);
    pixel(-5, 14, 21, 8, kit.jersey);
    pixel(-3, 20, 12, 12, kit.jersey);
    pixel(-2, 17, 8, 8, ink);
    pixel(0, 19, 4, 4, white);
    pixel(3, 1, 12, 11, ink);
    pixel(4, 2, 10, 5, kit.helmet);
    return;
  }
  chase(pixel, kit, phase, pedalReach, wheelAngle);
}

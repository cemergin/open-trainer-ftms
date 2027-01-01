import type { Paint } from "./road";
import { glint, reflection } from "./roadside-motion";
import { lettering } from "./roadside-details";
import { ink, cream, gold, rust, teal, box, cycle, disk, line, offset, wheel } from "./street-ink";
import { person, arm } from "./street-people";

const chili = "#db303c",
  silver = "#cad7e1",
  steel = "#566677",
  lime = "#afdf4c";

function trompo(p: Paint, t: number): void {
  // Heater, vertical spit, pineapple, thin overlapping slices and drip tray.
  box(p, -6, -14, 5, 14, chili);
  for (let i = 0; i < 5; i++) p(-5, -12 + 2 * i, 3, 0.7, "#ffab48");
  p(-0.75, -20, 1.5, 20, ink);
  p(-0.5, -19, 0.5, 18, cream);
  disk(p, 0, -16.5, 3, 1.75, "#be5223");
  disk(p, 0, -17, 2.75, 1.25, gold);
  for (const dx of [-2, 0, 2]) line(p, 0, -18, dx, -19.5, 0.85, lime);
  for (let j = 0; j < 14; j++) {
    const r = 5 - j * 0.215 + 0.2 * Math.cos(j * 4),
      y = j - 15;
    p(-r, y, 2 * r, 1, ink);
    p(-r + 0.5, y, 2 * r - 1, 1, j % 3 ? "#ac392a" : "#e46928");
    p(-r + 0.5, y, 1.5, 1, j % 3 ? gold : cream);
    const x = (cycle(t * 0.45 + Math.sin(j * 13) * 0.2) - 0.5) * (2 * r - 3);
    p(x - 0.6, y, 1.3, 0.75, j % 2 ? "#ffaf50" : "#f47927");
    p(r - 1, y, 0.5, 1, "#68243a");
  }
  disk(p, 0, -1.5, 6, 1.25, ink);
  disk(p, 0, -1.75, 5.5, 0.75, silver);
}

// Brushed sheet metal with a folded lip. Sunset and cool street reflections
// travel together, while the rivets and the lines in the sheet stay fixed.
function aluminum(p: Paint, x: number, y: number, w: number, h: number, t: number): void {
  box(p, x, y, w, h, steel);
  const sheet = offset(p, x + 1, y + 1);
  const width = w - 2,
    height = h - 2;
  sheet(0, 0, width, height, "#91a6b9");
  sheet(0, 0, width, height * 0.35, silver);
  sheet(0, height * 0.35, width, 0.65, "#eff9ff");
  sheet(0, height * 0.74, width, height * 0.26, "#63758a");
  sheet(0, height * 0.75, width, 0.65, "#e4bcab");
  for (let i = 0; i < width; i += 0.5) {
    const light = Math.sin(i * 0.45 + 0.45 * Math.sin(t));
    if (light > 0.32) sheet(i, 0, 0.5, height, light > 0.93 ? "#e7f6ffb0" : "#e1f5ff5e");
    if (light < -0.5) sheet(i, 0, 0.5, height, "#1e335d4d");
  }
  for (let j = 0; j < height; j += 1.5) sheet(0, j, width, 0.4, "#182c5144");
  for (const u of [1, width - 2])
    for (const v of [1, height - 2]) {
      sheet(u - 0.5, v - 0.5, 1.35, 1.35, steel);
      sheet(u - 0.5, v - 0.5, 0.8, 0.7, "#ffffff");
    }
  reflection(p, x + 1, y + 1, width, height, t * 0.5);
}

function canopy(p: Paint, t: number): void {
  for (const side of [-1, 1]) {
    const x = side * 20;
    p(x - 1.5, -47, 3, 30, ink);
    p(x - 1, -46, 2, 28, steel);
    p(x - 0.5, -46, 0.75, 28, silver);
    line(p, x, -33, side * 13, -41, 1.75, ink);
    line(p, x - 0.5, -33, side * 13, -41, 0.75, silver);
    p(x - 1, -30, 2, 0.75, cream);
  }
  // A shallow vent hood and a projecting stainless fascia.
  box(p, -17, -54, 11, 5, steel);
  p(-18, -54, 13, 1, silver);
  for (let i = 0; i < 4; i++) p(-16 + i * 2.5, -52, 1, 2, ink);
  for (let j = 0; j < 5; j++) {
    const half = 19 + j * 1.5;
    p(-half, -50 + j, half * 2, 1, ink);
    p(1 - half, -50 + j, half * 2 - 2, 1, j % 2 ? silver : "#98a9b9");
    for (let k = -2; k <= 2; k++) p(k * half * 0.36, -50 + j, 0.8, 1, steel);
  }
  aluminum(p, -26, -46, 52, 6, t);
  p(-23, -41, 46, 1, ink);
  p(-19, -40, 38, 0.5, "#ffbc6e");
  for (const x of [-14, 12]) {
    p(x - 5, -40, 12, 6, "#ffad5028");
    p(x - 3, -40, 9, 3, "#ffbd5266");
    p(x - 2, -40, 7, 1.25, "#fffadc");
  }
  glint(p, 21, -44, t * 1.4);
}

function taquero(p: Paint, t: number): void {
  const chef = offset(p, 3, -4.5);
  person(chef, cream, 0.35 * Math.sin(t * 3));
  chef(-5, -22, 10, 8, teal);
  chef(-3, -21, 6, 1, cream);
  disk(chef, 0, -32, 4.6, 2.4, cream);
  chef(-4, -32, 10, 1.5, chili);
  chef(2, -31, 5, 0.75, ink);
  arm(chef, -4, -21, -8, -16 + Math.sin(t * 5), cream);
  arm(chef, 4, -21, 9, -17, cream);
  line(chef, -8, -16 + Math.sin(t * 5), -11, -19 + Math.sin(t * 5), 1.5, silver);
}

function grill(p: Paint, t: number): void {
  box(p, -23, -21, 46, 4, silver);
  box(p, -5, -22.5, 16, 3, steel);
  for (let i = 0; i < 3; i++) {
    const x = -2 + i * 4.7;
    disk(p, x, -22.5, 2.5, 1, gold);
    disk(p, x, -22.8, 2, 0.6, cream);
    p(x - 1, -23.5, 2, 0.75, rust);
    p(x, -24, 0.75, 0.75, lime);
    const drift = cycle(t * 0.48 + i / 3);
    for (let j = 0; j < 6; j++)
      p(
        x + Math.sin(t * 3 + j * 0.6),
        -24 - 8 * drift - j * 0.5,
        1,
        0.6,
        drift < 0.7 ? "#fffce693" : "#fffce641",
      );
  }
  for (let i = 0; i < 3; i++) {
    const x = 12 + i * 3;
    const bottle = [chili, "#60a13e", gold][i] ?? teal;
    p(x - 0.5, -26, 3, 5, ink);
    p(x, -26, 2, 4.5, bottle);
    p(x + 0.5, -28, 1, 2, cream);
    p(x, -25, 0.5, 2.5, cream);
  }
  for (const x of [-20, -17]) disk(p, x, -22, 1.5, 1.25, lime);
}

export function taqueria(p: Paint, t: number): void {
  for (const x of [-15, 15]) wheel(p, x, -5, 5);
  canopy(p, t);
  taquero(p, t);
  trompo(offset(p, -11, -20), t);
  grill(p, t);
  aluminum(p, -23, -18, 46, 15, t);
  p(-22, -19, 44, 1, "#fcf0d4");
  p(-22, -18, 44, 1, "#31425f");
  for (const x of [-21, 14]) {
    p(x, -15, 7, 10, "#53657a");
    for (let i = 0; i < 5; i++) {
      p(x, -15 + i * 2, 7, 1, silver);
      p(x + 0.5, -14 + i * 2, 6, 0.5, "#202339");
    }
  }
  box(p, -12.5, -15.5, 25, 9.5, "#a52b32");
  lettering(p, "TACOS", -14, 1.2, cream);
  for (const x of [-12, 11]) p(x, -12, 1, 1, cream);
  p(-22, -4, 44, 0.65, "#f9fbff");
  glint(p, -19, -19, t * 1.3);
}

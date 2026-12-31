import type { Paint } from "./road";

const center = 299;
const tip = 4;
const red = "#ff2426",
  scarlet = "#da112a",
  shade = "#591237";
const ivory = "#fff6dc",
  amber = "#ffb348";

// In the 74-pixel silhouette the 250 m and 150 m decks sit at y=22 and 45.
function deck(p: Paint, y: number, r: number): void {
  p(center - r + 1, y - 2, r * 2 - 2, 6, shade);
  p(center - r, y - 1, r * 2, 4, "#281333");
  p(center - r, y - 1, r * 2, 0.75, ivory);
  p(center - r + 0.5, y + 2, r * 2 - 1, 1, red);
  p(center - r + 1, y + 3, r * 2 - 2, 0.5, amber);
  for (let i = 1; i < 2 * r - 1; i += 1.5) {
    p(center - r + i, y, 1, 1.5, i % 3 === 1 ? ivory : amber);
  }
}

// The gently flared legs open around the arch above the entrance.
function truss(p: Paint, y: number): void {
  const flared = Math.max(0, y - 40) / 38;
  const r = 1.45 + (y - 17) * 0.095 + 13.5 * flared ** 2;
  const white = (y >= 26 && y < 31) || (y >= 37 && y < 42);
  const paint = white ? ivory : red;
  const rail = 1.2 + flared * 2;
  const t = ((y - 17) % 7) / 7;
  const arch = Math.max(0, y - 57);
  const inside = arch > 0 ? 0.03 * arch ** 2 + Math.sqrt(arch) * 0.62 : 0;
  const span = r - inside;
  for (const side of [-1, 1]) {
    const x = center + side * r;
    p(x - rail - 1.5, y, 2 * rail + 3, 0.5, "#ff501651");
    p(x - rail, y, 2 * rail, 0.5, shade);
    p(x - rail + 0.5, y, 2 * rail - 1, 0.5, white ? "#e6a8bd" : scarlet);
    p(x - rail + 0.5, y, rail, 0.5, paint);
    p(x - rail + 0.5, y, 0.5, 0.5, white ? ivory : "#ff8a62");
    for (const u of [t, 1 - t]) {
      const joint = center + side * (inside + span * u);
      p(joint - 0.75, y, 1.5, 0.5, shade);
      p(joint - 0.5, y, 1, 0.5, paint);
    }
    if (arch > 0) {
      const inner = center + side * inside;
      p(inner - 1, y, 2, 0.5, red);
      p(inner - 0.25, y, 0.5, 0.5, amber);
    }
  }
  if (t === 0 && !arch) p(center - r, y, r * 2, 1, paint);
}

export function tokyoTower(p: Paint): void {
  for (let y = 17; y < 78; y += 0.5) truss(p, y);
  p(center - 1.5, tip + 2, 3, 15, shade);
  for (let i = 0; i < 6; i++) {
    const r = i < 2 ? 0.75 : 1.5;
    p(center - r, tip + i * 2.5, r * 2, 2.5, i % 2 ? ivory : red);
  }
  p(center - 2.5, 16, 5, 1, ivory);
  p(center - 3, 18, 6, 1, red);
  deck(p, 22, 5.5);
  deck(p, 45, 11.5);
  p(center - 10, 72, 20, 6, shade);
  p(center - 11, 72, 22, 1, red);
  for (let i = -9; i <= 9; i += 2) p(center + i, 74, 1, 2, amber);
  p(center - 1, tip - 1, 2, 2, red);
  p(center - 0.5, tip - 0.5, 1, 1, ivory);
}

// The skyline cache stays still. Draw only the beacon and broken red
// reflections in the moving pass, using the same camera pan as the tower.
export function towerLights(p: Paint, time: number): void {
  const pulse = (0.5 + 0.5 * Math.cos(time * 2.4)) ** 4;
  const r = 1.5 + 2.2 * pulse;
  p(center - r, tip - r, r * 2, r * 2, "#ff371f36");
  p(center - r, tip - 0.5, 2 * r, 1, "#ff603dcc");
  p(center - 0.5, tip - 0.5, 1, 1, ivory);
  for (let i = 0; i < 8; i++) {
    const wave = Math.sin(i * 2.9 + time * 1.7);
    const width = 4 + wave * 2 + i * 0.55;
    p(center - width / 2 + wave * 3, 81 + i * 2, width, 0.75, i % 3 ? "#ff4627bb" : "#ffbd78db");
  }
}

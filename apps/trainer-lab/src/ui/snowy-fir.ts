import type { Paint } from "./road";

const ink = "#151c40",
  frost = "#dcfaff";

function branch(
  tier: number,
  side: number,
  time: number,
): { x: number; y: number; length: number; rise: number; lift: number } {
  const angle = time * 1.65 - tier * 0.32;
  return {
    x: Math.sin(angle) * (1.55 - tier * 0.29),
    y: -57 + tier * 6.6,
    length: 3 + tier * 2,
    rise: 6 + tier * 0.85,
    lift: 0.94 * Math.sin(angle * 1.7 + side * 1.15),
  };
}

// Snow clings in clumps along the top of a bough. The needle fringe
// hangs below, with longer tufts towards the tip.
function bough(p: Paint, tier: number, side: number, time: number): void {
  const { x, y, length, rise, lift } = branch(tier, side, time);
  const lit = side < 0;
  for (let i = 0; i <= length; i++) {
    const t = i / length;
    const u = x + side * i - 0.55;
    const top = y + rise * (1 - (1 - t) ** 1.5) + lift * t * t;
    const tuft = (i + tier * 3 + side + 1) % 4;
    const depth = (1 - t) * (6 + tier) + 2.6 + tuft * 0.48;
    p(u, top, 1.12, depth, ink);
    p(u, top, 1.12, depth * 0.79, lit ? "#16526a" : "#233458");
    p(u, top, 1.12, depth * 0.59, lit ? "#298580" : "#24506b");
    const drift = Math.sin(i * 1.14 + tier * 2 + side);
    const cap = 1.5 + tuft * 0.28 + drift * 0.6;
    p(u, top - 0.5, 1.12, cap + 0.8, lit ? "#61aed5" : "#51669b");
    p(u, top - 0.5, 1.12, cap, lit ? frost : "#a4d8ff");
    if (drift > 0.55) p(u + 0.18, top + cap, 0.5, 1.2 + drift, lit ? "#a4e4ff" : "#6185ae");
    if (tuft === 2) p(u - 0.27, top - 0.95, 1.6, 1.15, lit ? "#fff9ef" : frost);
  }
}

function lights(p: Paint, x: number, y: number, tier: number, time: number): void {
  // One short swag of lights follows the front of each branch tier.
  for (let i = -tier; i <= tier; i += 2) {
    const u = x + i * 1.92,
      v = y + 8 + tier * 0.95 - Math.abs(i) * 0.38;
    const glow = Math.sin(time * 2.1 + i * 2 + tier * 1.4);
    const color = (i + tier) % 4 === 0 ? "#ff9f4a" : "#ff638a";
    p(u - 1.4, v - 1.4, 2.8, 2.8, glow > 0.65 ? "#ffbb684a" : "#ffb05c21");
    p(u - 0.74, v - 0.72, 1.48, 1.5, color);
    p(u - 0.57, v - 0.6, 0.84, 0.84, "#fff6cb");
    if (glow > 0.85) {
      const ray = (glow - 0.85) * 12;
      p(u - ray, v - 0.23, 2 * ray, 0.46, "#fffad3b3");
      p(u - 0.23, v - ray, 0.46, 2 * ray, "#fffad3b3");
    }
  }
}

function powder(p: Paint, time: number): void {
  // Start each short cascade on a different branch. Positive fractional
  // phases also work for trees whose scene clock has a negative offset.
  for (let i = 0; i < 7; i++) {
    const clock = time / 4.6 + i * 0.39;
    const elapsed = (clock - Math.floor(clock)) * 4.6;
    const age = elapsed / 2;
    if (age >= 1) continue;
    const side = i % 2 === 0 ? -1 : 1;
    // Keep the release point fixed as the branch swings back.
    const tip = branch(i % 4, side, time - elapsed);
    const x = tip.x + side * (tip.length + age * 2) + Math.sin(age * 5) * 0.84;
    const y = tip.y + tip.rise + tip.lift + age * age * 13;
    const r = 0.52 * (1 - age * 0.65);
    p(x - r, y - r, 2 * r, 2 * r, "#ebffffd9");
    p(x + side * 0.6, y - 1 - age, 0.5, 0.5, "#d2fbff9c");
  }
}

export function snowyFir(p: Paint, time: number): void {
  p(-1.8, -20, 3.6, 20, ink);
  p(-1.6, -13, 1, 13, "#99536a");
  p(-5, -1.5, 10, 1.5, "#7796cc");
  p(-4, -2, 5, 1.3, frost);
  p(1, -1.7, 2.5, 0.85, "#aed7ff");
  // Wind bends the crown first and leaves the trunk planted.
  for (let tier = 5; tier >= 0; tier--) {
    for (const side of [-1, 1]) bough(p, tier, side, time);
    const { x, y } = branch(tier, 1, time);
    lights(p, x, y, tier, time);
  }
  powder(p, time);
}

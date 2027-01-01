import type { Paint } from "./road";
import type { StreetEffort } from "./street-satire";
import { person } from "./street-people";
import { ink, skin, gold, cream, teal, aqua, rust, disk, line, offset } from "./street-ink";

// One coordinate system along the fingerboard, origin at the sound hole.
// The bridge, string courses, nut and tuners all share the same incline.
function guitar(p: Paint): void {
  const fret: Paint = (u, v, w, h, c) => {
    const steps = Math.ceil(w * 2);
    const rows = Math.ceil(h * 2);
    for (let i = 0; i < steps; i++) {
      const a = u + i * 0.5;
      for (let j = 0; j < rows; j++) {
        const b = v + j * 0.5;
        p(
          -1 + Math.round((a * 0.94 + b * 0.342) * 2) * 0.5,
          -15 + Math.round((b * 0.94 - a * 0.342) * 2) * 0.5,
          0.6,
          0.6,
          c,
        );
      }
    }
  };
  // The lower bout and upper bout narrow into a waist below the strings.
  for (const [r, c] of [
    [0, ink],
    [0.6, "#8c3e36"],
    [1.25, "#e07435"],
    [1.75, gold],
  ] as const) {
    disk(p, -4.4, -13.75, 5.3 - r, 5.75 - r, c);
    disk(p, 1.4, -16, 4.5 - r, 4.6 - r, c);
  }
  disk(p, -1, -15, 3.5, 3.5, gold);
  disk(p, -1, -15, 2.4, 2.4, cream);
  disk(p, -1, -15, 2, 2, "#9c5030");
  disk(p, -1, -15, 1.65, 1.65, ink);
  line(p, -8, -15, -7, -17, 0.55, cream);
  line(p, -7, -17, -5, -18, 0.55, cream);
  fret(-5, -2, 1.25, 4, "#58233a");
  fret(-4.5, -1, 0.5, 2, cream);
  fret(2, -1.25, 12, 2.5, ink);
  fret(2, -0.95, 12, 1.75, "#654050");
  for (const x of [3, 4, 5, 6.5, 8, 10, 12]) fret(x, -1, 0.5, 2, "#af9290");
  fret(13.5, -1.25, 0.6, 2.25, cream);
  fret(14, -1.6, 4.25, 3.2, ink);
  fret(14, -1, 3.75, 2.1, "#b95632");
  fret(14, -1, 3.5, 0.5, gold);
  for (const side of [-1, 1]) {
    fret(-4, side * 0.5 - 0.25, 18, 0.5, side < 0 ? "#ffe9ab" : "#c4936d");
    for (const peg of [14.5, 16, 17.5]) {
      fret(peg, side * 1.9 - 0.5, 0.75, 1, ink);
      fret(peg, side * 2.25 - 0.25, 0.75, 0.5, cream);
    }
  }
}

function sleeve(p: Paint, x: number, y: number, u: number, v: number): void {
  line(p, x, y, u, v, 3.7, ink);
  line(p, x, y, u, v, 2.6, rust);
  line(p, x - 0.5, y - 0.65, u - 0.5, v - 0.65, 0.75, "#ed9377");
  disk(p, u, v, 1.75, 1.75, ink);
  disk(p, u, v, 1.25, 1.25, cream);
}

export function musician(p: Paint, _t: number, effort?: StreetEffort): void {
  const beat = effort?.beat ?? 0;
  person(p, rust, beat * 0.6);
  const cap = offset(p, beat * 0.39, beat * 0.45);
  disk(cap, 0, -33, 4.5, 2.5, ink);
  disk(cap, 0, -33, 4, 2, teal);
  cap(-4, -32, 10, 1, ink);
  cap(-4, -33, 8, 0.6, gold);
  cap(-3, -34.5, 2, 0.5, aqua);
  line(p, 3, -22, -5, -16, 1.6, ink);
  line(p, 3, -22, -5, -16, 0.6, gold);

  // Cradle the neck from below. Only the fingertips cross the strings.
  sleeve(p, 4, -21, 6, -14);
  line(p, 6, -14, 9, -17.5, 2.8, ink);
  line(p, 6, -14, 9, -17.5, 1.65, skin);
  disk(p, 9, -17.7, 2, 1.65, ink);
  disk(p, 9.75, -19.7, 0.9, 1.15, skin);
  guitar(p);
  for (let finger = 0; finger < 3; finger++) {
    const x = 8 + finger,
      y = -18.6 - finger * 0.35;
    p(x - 0.25, y - 0.25, 1.25, 2.5, ink);
    p(x, y, 0.8, 1.9, skin);
    p(x, y, 0.75, 0.6, cream);
  }
  line(p, 8.5, -16.8, 10.5, -17.8, 1, skin);

  // Keep the elbow anchored and sweep the pick across the sound hole.
  sleeve(p, -4, -21, -7, -17.5);
  const x = -2.5 + beat * 0.6,
    y = -14.5 + beat * 1.75;
  line(p, -7, -17.5, x, y, 2.5, ink);
  line(p, -7, -17.5, x, y, 1.65, skin);
  disk(p, x, y, 1.5, 1.4, ink);
  disk(p, x, y, 1, 1, skin);
  p(x, y - 0.75, 0.7, 0.6, cream);
  p(x + 0.75, y, 0.75, 0.75, aqua);
  if (effort?.pedaling) {
    const notes = offset(p, 12, -33 + beat * 2);
    disk(notes, 0, 0, 1.75, 1.25, aqua);
    notes(0.75, -6, 1, 6, aqua);
    notes(1, -6, 3, 1.5, aqua);
    notes(1, -6, 2, 0.5, cream);
  }
}

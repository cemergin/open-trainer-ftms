import type { Paint, View } from "./road";

const ink = "#201838";
const cream = "#fff2ba";

function sail(p: Paint, x: number, y: number, tint: string): void {
  p(x - 8, y, 17, 1, ink);
  p(x - 6, y + 1, 12, 1, ink);
  p(x - 7, y - 0.5, 14, 0.5, cream);
  p(x, y - 15, 0.5, 15, ink);
  for (let i = 0; i < 13; i++) {
    const w = (i + 1) * 0.5;
    p(x - w, y - 14 + i, w, 1, i > 9 ? tint : cream);
    p(x + 1, y - 14 + i, w * 0.72, 1, "#ff9f9e");
    p(x - 1.2, y - 14 + i, 1.2, 1, "#80436e51");
  }
  p(x + 0.5, y - 15, 3, 1, tint);
  for (let i = 0; i < 4; i++)
    p(x - 5 + (i % 2) * 3, y + 2.5 + i * 1.32, 8 - i, 0.6, i % 2 ? "#fff9d175" : "#24173d90");
}

function ferry(p: Paint, x: number, y: number, tint: string): void {
  p(x - 14, y - 1, 28, 1, ink);
  p(x - 12, y, 24, 1, ink);
  p(x - 10, y - 5, 19, 4, ink);
  p(x - 6, y - 7, 10, 2, ink);
  p(x - 1, y - 10, 0.64, 3, ink);
  p(x - 1, y - 10, 1, 1, tint);
  p(x - 11, y - 5, 21, 0.6, cream);
  for (let i = 0; i < 8; i++) p(x - 9 + i * 2.2, y - 4, 1.5, 1.5, i % 3 ? tint : cream);
  p(x - 13, y - 1.5, 26, 0.6, tint);
  for (let i = 0; i < 4; i++) p(x - 10 + i * 2, y + 1.5 + i, 16 - i * 3, 0.5, tint + "99");
}

// The waterfront pans faster than the skyline behind it.
// Keep the centre clear for the sun, the pickup line and distant riders.
export function waterfront(p: Paint, track: View["track"], y: number, margin = 0): void {
  for (let i = -margin; i < 60 + margin; i++) {
    const x = i * 8;
    const h = 1 + ((i * 7 + 30) % 5) * 0.4;
    p(x, y - h, 8, h + 1, ink);
    p(x, y - h, 6, 0.5, "#fda3aa85");
    p(x + 1, y - h - 0.45, 1.25, 0.75, i % 3 ? cream : track.trim);
    for (let j = 0; j < 4; j++) {
      p(
        x + ((i * j) % 3),
        y + 1.5 + j * 1.33,
        2.5 + j,
        0.72,
        j % 2 ? ink + "76" : track.trim + "55",
      );
    }
  }
  for (const x of [26, 125, 352, 456]) {
    p(x, y - 6, 0.55, 6, ink);
    p(x - 2, y - 6, 5, 0.6, ink);
    p(x - 2, y - 5.5, 1, 0.76, cream);
    p(x + 2, y - 5.5, 1, 0.76, cream);
  }
  if (track.surface === "coast") {
    sail(p, 80, 89, track.trim);
    sail(p, 446, 89, "#fe7358");
  } else if (track.surface !== "desert") {
    ferry(p, track.surface === "canal" ? 92 : 417, 89, track.trim);
  }
}

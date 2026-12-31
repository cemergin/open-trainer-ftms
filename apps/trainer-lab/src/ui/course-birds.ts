import type { Paint, View } from "./road";
import { slice } from "./track-geometry";

// A gull balances on the top rail, then lifts off as the peloton arrives.
// Its takeoff follows distance, so pausing, resuming and seeking agree.
export function railBird(p: Paint, view: View, still: boolean): void {
  const station = Math.ceil((view.meters - 8) / 72) * 72 + 4;
  const ahead = station - view.meters;
  if (ahead > 25 || ahead < -4) return;
  const side = (station - 4) % 144 === 0 ? -1 : 1;
  const flight = still ? 0 : Math.max(0, 3.1 - ahead);
  const plane = slice(view, ahead + flight * 0.66);
  const x = plane.center + side * (3.49 + flight * 0.54) * plane.scale;
  const y = plane.ground - (0.513 + flight * 0.44) * plane.scale;
  const unit = plane.scale * 0.022;
  const mark: Paint = (u, v, w, h, c) =>
    p(x + (side < 0 ? u : -u - w) * unit, y + v * unit, w * unit, h * unit, c);
  const dark = "#262143",
    white = "#fff6de",
    shadow = "#a2a2cc";
  for (const u of [-1, 2]) mark(u, -3, 1, 3, "#ff934d");
  mark(-8, -7, 13, 4, dark);
  mark(-11, -8, 7, 2, dark);
  mark(-6, -4, 9, 2, dark);
  mark(-7, -7, 12, 3, white);
  mark(-5, -4, 8, 1, shadow);
  mark(1, -11, 6, 7, dark);
  mark(2, -11, 4, 6, white);
  mark(4, -10, 1.2, 1.2, dark);
  mark(6, -9, 4, 1.5, "#ffad44");
  if (!flight) {
    mark(-8, -7, 8, 2, shadow);
    mark(-8, -6, 4, 1, dark);
    return;
  }
  const flap = Math.sin(flight * 3.6);
  for (const d of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const v = -7 - Math.sin(i * 0.36) * 3 - flap * i;
      mark(d * i * 1.45 - 3, v, 2, 3, i > 5 ? dark : shadow);
      mark(d * i * 1.45 - 3, v, 2, 1, white);
    }
  }
}

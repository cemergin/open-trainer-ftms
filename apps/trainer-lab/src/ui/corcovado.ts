import type { Paint } from "./road";

// Half-unit terraces match the existing skyline grid. The sun is to the right.
const outline = "#352453",
  shadow = "#756391",
  violet = "#ad97bb",
  stone = "#ebcdcb",
  warm = "#ffe2b6",
  light = "#fffad8";

function sleeves(p: Paint): void {
  for (const side of [-1, 1]) {
    const paint: Paint = (x, y, w, h, c) => p(128 + (side === 1 ? x : -x - w), y, w, h, c);
    for (let i = 0; i < 25; i++) {
      const x = 1 + i * 0.5;
      const top = 12.5 + Math.min(1, i / 8);
      const drop = 5.5 - i * 0.125;
      paint(x, top, 0.5, drop + 1, outline);
      paint(x, top + 0.5, 0.5, drop, shadow);
      paint(x, top + 0.5, 0.5, drop * 0.67, side > 0 ? stone : violet);
      paint(x, top + 0.5, 0.5, 1, light);
      paint(x, top + 1.5, 0.5, 0.5, warm);
      if (i % 6 === 4) paint(x, top + 2, 0.5, 1, stone);
    }
    paint(12.5, 13, 1, 4, shadow);
    paint(13, 13, 0.5, 3.5, light);
    paint(13.5, 13.5, 3, 2.5, outline);
    paint(13.5, 13.5, 2.5, 1.5, stone);
    paint(14, 13, 1, 0.5, light);
    paint(14, 13.5, 3, 0.5, light);
    paint(15, 14, 2.5, 0.5, warm);
    paint(15, 15, 2, 0.5, violet);
    paint(3, 17.5, 3.5, 0.5, stone);
    paint(3, 18, 2, 0.5, warm);
  }
}

function mantle(p: Paint): void {
  for (let i = 0; i < 48; i++) {
    const y = 12.5 + i * 0.5;
    const r = 3.5 + Math.max(0, i - 16) * 0.055 + Math.max(0, 9 - i) * 0.095;
    p(128 - r, y, 2 * r, 0.5, outline);
    p(128 - r + 0.5, y, 2 * r - 1, 0.5, shadow);
    p(128 - r + 1, y, 2 * r - 1.5, 0.5, violet);
    p(127.5 - i * 0.025, y, r + i * 0.025, 0.5, stone);
    p(126.5 + i * 0.07, y, 1 + i * 0.033, 0.5, warm);
    p(128 + r - 1, y, 1, 0.5, light);
    if (i > 12) {
      p(126.5 - i * 0.04, y, 0.5, 0.5, stone);
      p(127.5 - i * 0.03, y, 0.55, 0.5, shadow);
      p(128 + i * 0.045, y, 0.5, 0.5, light);
    }
  }
  // Mantle crossing the chest, with a narrow raised border.
  for (let i = 0; i < 10; i++) {
    p(130.5 - i * 0.5, 14 + i * 0.5, 1, 1.5, violet);
    p(131 - i * 0.5, 14 + i * 0.5, 0.5, 1.5, light);
  }
  p(126, 13, 3.5, 1, shadow);
  p(127, 14, 2, 0.5, violet);
  p(127, 16, 1.5, 1.5, shadow);
  p(127.5, 16, 0.5, 1, warm);
}

function head(p: Paint): void {
  p(126.5, 7.5, 3.5, 6, outline);
  p(126, 8.5, 4.5, 4.5, outline);
  p(127, 7, 2.5, 0.5, light);
  p(126.5, 8, 3.5, 4.5, shadow);
  p(127, 7.5, 3, 1, violet);
  p(128.5, 7.5, 1.5, 1, light);
  p(129.5, 8, 1, 4.5, warm);
  p(127.5, 8.5, 2, 3, stone);
  p(129, 9, 0.5, 2.5, light);
  p(127.5, 9.5, 1, 0.5, shadow);
  p(127.5, 11, 1, 0.5, violet);
  p(128, 11.5, 1.5, 1, shadow);
  p(128.5, 12, 0.5, 0.5, stone);
  p(126.5, 10.5, 0.5, 2, violet);
  p(129.5, 12, 0.5, 1, stone);
}

export function corcovado(p: Paint): void {
  // Anchor the monument on a terraced spur cut into the mountain.
  for (let j = 0; j < 8; j++) {
    const w = 7 + j * 1.8;
    p(128 - w, 38.5 + j, w * 2, 1, "#252551");
    p(128 + w - 4, 38.5 + j, 4, 1, "#855781");
    p(127 - w * 0.65, 38.5 + j, 2, 1, outline);
  }
  p(120, 39, 16, 3, outline);
  p(121.5, 36.5, 13, 4, shadow);
  p(122, 37, 8, 3, outline);
  p(131, 37, 3, 3, violet);
  p(121, 36, 14, 1, outline);
  p(122, 36, 12, 0.5, warm);
  p(119, 40, 18, 0.5, stone);
  p(117, 41.5, 22, 0.5, shadow);
  for (let x = 119; x < 138; x += 2.5) p(x, 40.5, 1, 0.5, light);
  sleeves(p);
  mantle(p);
  head(p);
}

// Half-unit strokes are single pixels on the 2x circuit canvas.
export type Paint = (x: number, y: number, w: number, h: number, color: string) => void;
const night = "#161434",
  cream = "#fff2be",
  gold = "#ffb158",
  coral = "#ff6b79",
  aqua = "#7bf5ec";

export function ridge(p: Paint, end: number, color: string, top: (x: number) => number): void {
  for (let x = 0; x < end; x += 0.5) {
    const y = top(x);
    p(x, y, 0.5, 78 - y, color);
  }
}

export function highRise(p: Paint, x: number, y: number, w: number, light: string): void {
  p(x, y, w, 78 - y, night);
  p(x, y, w, 1, light);
  p(x, y, 1, 78 - y, light);
  p(x + w * 0.73, y + 1, w * 0.27, 77 - y, "#564071");
  for (let j = y + 3; j < 77; j += 2) {
    for (let i = x + 2; i < x + w - 1; i += 2) {
      p(i, j, 1, 0.5, Math.sin(i * j) > 0.45 ? light : "#7059ad");
    }
  }
}

// The letters follow the slope of Mount Lee. Drawing each stroke keeps them legible
// regardless of the fonts installed on the rider's computer.
function hillSign(p: Paint): void {
  const o = [14, 17, 17, 17, 17, 17, 14],
    l = [16, 16, 16, 16, 16, 16, 31];
  const letters = [
    [17, 17, 17, 31, 17, 17, 17],
    o,
    l,
    l,
    [17, 17, 10, 4, 4, 4, 4],
    [17, 17, 17, 21, 21, 21, 10],
    o,
    o,
    [30, 17, 17, 17, 17, 17, 30],
  ];
  letters.forEach((letter, i) => {
    const x = 106 + 10 * i,
      y = 34 + Math.round(Math.abs(3 - i) * 0.65);
    p(x + 1, y + 8, 0.5, 4, night);
    p(x + 6, y + 8, 0.5, 4, night);
    letter.forEach((row, j) => {
      for (let k = 0; k < 5; k++) {
        if ((row & (16 >> k)) === 0) continue;
        p(x + k * 1.5 + 0.5, y + j * 1.5 + 1, 1.5, 1.5, night);
        p(x + k * 1.5, y + j * 1.5, 1.5, 1.5, cream);
      }
    });
  });
}

export function losAngeles(p: Paint): void {
  ridge(p, 480, "#c24c6b", (x) => 49 + 6 * Math.sin(x / 28) + 3 * Math.sin(x / 7) + Math.sin(x));
  ridge(
    p,
    268,
    "#853464",
    (x) => 34 + 0.18 * Math.abs(x - 115) + Math.sin(x / 13) + Math.cos(x / 2) * 0.5,
  );
  hillSign(p);
  ridge(
    p,
    260,
    "#432052",
    (x) => 54 + 0.12 * Math.abs(x - 110) + Math.sin(x / 16) * 3 + Math.cos(x / 5),
  );
  p(0, 75, 480, 3, night);
  for (let i = 0; i < 106; i++)
    p((i * 97) % 235, 69 + 7 * Math.sin(i * 4), 1.5, 0.5, i % 4 ? gold : cream);
  // Downtown and the stepped crown of the Library Tower.
  for (const [x, y, w] of [
    [295, 60, 19],
    [316, 43, 21],
    [339, 28, 20],
    [364, 36, 22],
    [389, 50, 13],
    [405, 40, 27],
    [434, 56, 23],
    [460, 47, 21],
  ] as const)
    highRise(p, x, y, w, x % 2 ? coral : aqua);
  for (let i = 0; i < 3; i++) highRise(p, 343 - i * 2, 18 + i * 4, 12 + i * 4, gold);
  p(373, 23, 1, 14, cream);
  p(372.5, 23, 2, 1, coral);
  for (let i = 0; i < 7; i++) p(365, 36 - i, 20 - i * 2, 1, night);
  for (let i = 0; i < 10; i++) highRise(p, 279 + i * 22, 63 + (i % 3) * 3, 20, gold);
}

function canalHouse(p: Paint, x: number, index: number): void {
  const y = 38 + Math.round(Math.sin(index * 7) * 7),
    brick = index % 2 ? "#8b384c" : "#28446a";
  p(x, y, 23, 78 - y, brick);
  p(x, y, 3, 78 - y, night);
  for (let i = 0; i < 12; i++) {
    const inset =
      index % 3 === 0
        ? Math.floor(i / 3) * 3
        : Math.min(9, Math.round(i * (index % 3 === 1 ? 0.9 : 0.65)));
    p(x + inset, y - i, 23 - inset * 2, 1, cream);
    p(x + inset + 1, y - i, 21 - inset * 2, 1, brick);
  }
  p(x + 10, y - 12, 3, 2, cream);
  p(x + 10, y - 7, 3, 5, night);
  p(x + 10, y - 7, 1, 4, gold);
  for (let j = y + 2; j < 72; j += 9) {
    p(x, j - 1, 23, 0.5, cream);
    for (let i = 0; i < 3; i++) {
      const dx = x + 4 + i * 6;
      p(dx, j + 1, 4, 6, night);
      p(dx + 0.5, j + 1, 3, 5, (dx + j) % 5 ? gold : aqua);
      p(dx + 1.5, j + 1, 0.5, 5, night);
      p(dx, j + 3, 4, 0.5, night);
    }
  }
  p(x + 9, 68, 5, 10, night);
  p(x + 10, 69, 3, 2, cream);
}

export function amsterdam(p: Paint): void {
  // A windmill beyond the canal. Four blades with a broad leading edge.
  for (let i = 0; i < 40; i++) p(198 - i * 0.2, 37 + i, 12 + i * 0.4, 1, night);
  p(188, 57, 32, 3, gold);
  p(188, 60, 32, 1, night);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.6;
    for (let j = 0; j < 30; j += 0.5) {
      const x = 204 + j * Math.cos(a),
        y = 37 + j * Math.sin(a);
      for (let k = 0; k < (j > 10 ? 4 : 1); k += 0.5)
        p(x - k * Math.sin(a), y + k * Math.cos(a), 1, 1, k < 1 ? cream : night);
    }
  }
  p(202, 35, 5, 5, gold);
  for (let i = 0; i < 8; i++) {
    canalHouse(p, -12 + 24 * i, i);
    canalHouse(p, 302 + 24 * i, 11 - i);
  }
  p(0, 75, 480, 3, night);
  for (let i = -65; i <= 65; i++) {
    const y = 60 + Math.floor((i * i) / 350);
    p(239 + i, y, 1, 78 - y, night);
    p(239 + i, y, 1, 1, gold);
    if (i % 4 === 0) p(239 + i, y - 4, 1, 4, night);
    p(239 + i, y - 4, 1, 1, night);
  }
  for (const x of [202, 239, 276]) {
    for (let i = -14; i <= 14; i++) {
      const y = 78 - Math.floor(Math.sqrt(196 - i * i) * (x === 239 ? 0.85 : 0.55));
      p(x + i, y, 1, 78 - y, "#376794");
      p(x + i, y - 1, 1, 1, cream);
    }
  }
}

function parthenon(p: Paint): void {
  p(98, 29, 94, 21, "#90506e");
  for (let i = 0; i < 8; i++) {
    const x = 99 + 12 * i;
    p(x, 31, 9, 2, cream);
    p(x + 1, 33, 7, 17, gold);
    p(x + 1, 33, 2, 17, cream);
    for (let j = 0; j < 3; j++) p(x + 3 + j * 1.5, 33, 0.5, 17, "#bc676d");
    p(x + 7, 33, 1, 17, "#814773");
  }
  for (let i = 0; i < 3; i++) p(96 - i * 3, 49 + i * 1.5, 99 + 6 * i, 1.5, i % 2 ? gold : cream);
  p(95, 25, 100, 5, cream);
  for (let i = 0; i < 25; i++) p(96 + i * 4, 26, 2, 3, "#c67869");
  for (let x = -52; x <= 52; x += 0.5) {
    const y = 14 + Math.floor(Math.abs(x) / 4);
    p(145 + x, y, 0.5, 27 - y, "#c77665");
    p(145 + x, y, 0.5, 1, cream);
    p(145 + x, y + 1, 0.5, 1, gold);
  }
  p(93, 25, 104, 1, cream);
}

export function athens(p: Paint): void {
  ridge(
    p,
    480,
    "#8f5baf",
    (x) => 50 + 9 * Math.sin(x / 54) + 5 * Math.cos(x / 18) + Math.sin(x / 2) * 0.75,
  );
  ridge(
    p,
    270,
    "#573478",
    (x) => 53 + Math.max(0, Math.abs(x - 143) - 52) * 0.23 + Math.sin(x / 3) * 1.5,
  );
  for (let i = 0; i < 60; i++)
    p(71 + 2.5 * i, 54 + (i % 5), 1 + Math.sin(i), 7 + 4 * Math.cos(i), "#bb629e");
  parthenon(p);
  for (let i = 0; i < 46; i++) {
    const x = i * 11 - 5,
      y = 67 + 5 * Math.sin(i) - Math.max(0, 19 - Math.abs(394 - x) / 4);
    p(x, y, 13, 78 - y, "#ede2fc");
    p(x, y, 4, 78 - y, "#8966ae");
    p(x, y, 13, 1, "#41499c");
    p(x + 6, y + 3, 3, 5, "#473684");
    p(x + 6, y + 4, 2, 2, gold);
  }
  for (const x of [44, 67, 225, 309, 356, 438]) {
    for (let j = 0; j < 40; j++) {
      const width = 3 * Math.sin((Math.PI * j) / 40);
      p(x - width, 38 + j, 1 + 2 * width, 1, night);
    }
  }
  p(0, 76, 480, 2, night);
}

function prang(p: Paint, x: number, h: number): void {
  // Wat Arun’s tapering porcelain spires and stepped galleries.
  const top = 78 - h;
  p(x, top - 5, 0.5, 8, cream);
  p(x - 1, top - 2, 2.5, 1, gold);
  for (let j = 0; j < h; j++) {
    const t = j / h;
    const w = 1 + Math.floor(t ** 1.6 * h * 0.31);
    p(x - w, top + j, w * 2 + 1, 1, night);
    p(x - w, top + j, w + 1, 1, "#e3645b");
    p(x - w, top + j, 1, 1, cream);
    if (j % 4 === 1) p(x - w - 1, top + j, w * 2 + 3, 1, j % 8 === 1 ? gold : cream);
    if (j % 4 === 2) for (let i = -w; i < w; i += 3) p(x + i, top + j, 1, 2, i % 2 ? gold : aqua);
  }
}

export function bangkok(p: Paint): void {
  for (const [x, y, w] of [
    [0, 57, 38],
    [40, 48, 17],
    [240, 52, 25],
    [268, 63, 14],
    [288, 36, 27],
    [318, 51, 13],
    [335, 15, 29],
    [368, 40, 18],
    [389, 47, 27],
    [420, 30, 27],
    [452, 48, 28],
  ] as const)
    highRise(p, x, y, w, x % 2 ? aqua : coral);
  // A staggered cut into the facade of MahaNakhon.
  for (let i = 0; i < 12; i++) {
    const x = 335 + Math.abs(5 - i) * 3.5,
      y = 20 + 4 * i;
    p(x, y, 9, 6, "#ab308d");
    p(x, y + 5, 9, 1, aqua);
    p(x + 8, y, 1, 6, cream);
  }
  for (const x of [74, 195]) prang(p, x, 32);
  for (const x of [102, 166]) prang(p, x, 43);
  prang(p, 134, 61);
  for (let i = 0; i < 10; i++) {
    const x = 24 + 48 * i;
    p(x - 24, 71, 48, 7, night);
    for (let j = -23; j <= 23; j++) {
      const y = 62 + Math.min(11, Math.abs(j) * 0.6) - Math.max(0, Math.abs(j) - 20);
      p(x + j, y, 1, 77 - y, night);
      p(x + j, y, 1, 1, gold);
      if (j % 4 === 0) p(x + j, 74, 1.5, 3, cream);
    }
    p(x, 57, 1, 6, gold);
  }
}

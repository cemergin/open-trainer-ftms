// The chase camera uses 480 × 97 logical units. Half a unit is a physical pixel.
type Paint = (x: number, y: number, width: number, height: number, color: string) => void;
const ink = "#141339",
  cream = "#fff7c9",
  peach = "#ffa573",
  cyan = "#60faeb",
  pink = "#ff528d";

function line(
  p: Paint,
  x: number,
  y: number,
  x2: number,
  y2: number,
  color: string,
  width = 0.5,
): void {
  const n = Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y)) * 2);
  for (let i = 0; i <= n; i++)
    p(x + ((x2 - x) * i) / n, y + ((y2 - y) * i) / n, width, width, color);
}

function hill(p: Paint, color: string, profile: (x: number) => number): void {
  for (let x = 0; x < 480; x += 0.5) {
    const y = profile(x);
    if (y < 79) p(x, y, 0.5, 79 - y, color);
  }
}

function cityLights(p: Paint, start: number, end: number, height: number, color: string): void {
  for (let x = start; x < end; x += 9) {
    const top = 74 - height * (0.51 + 0.49 * Math.cos(x * 0.618));
    p(x, top, 9, 79 - top, color);
    p(x + 1, top - 2, 4, 3, color);
    p(x, top, 0.5, 79 - top, peach);
    for (let y = top + 1.5; y < 78; y += 2.5)
      for (let k = 1; k < 4; k++)
        if (Math.cos(x * k + y) > -0.1) p(x + 2 * k, y, 1, 1, k === 2 ? cyan : cream);
  }
}

function sydney(p: Paint): void {
  cityLights(p, 0, 270, 24, "#494295");
  cityLights(p, 398, 480, 31, "#674b9a");
  // Harbour Bridge through-arch and stone pylons.
  for (let x = 0; x <= 184; x += 0.5) {
    const arch = 1 - ((x - 92) / 92) ** 2;
    p(23 + x, 66 - 39 * arch, 0.5, 2, ink);
    p(23 + x, 65 - 39 * arch, 0.5, 0.5, peach);
    p(23 + x, 73 - 41 * arch, 0.5, 1.5, ink);
    if (x % 4 === 0) p(23 + x, 66 - 39 * arch, 0.5, 39 * arch + 0.5, ink);
    if (x % 4 === 0 && x < 184)
      line(p, 23 + x, 67 - 39 * arch, 27 + x, 73 - 41 * (1 - ((x - 88) / 92) ** 2), ink);
  }
  p(0, 66, 249, 4, ink);
  for (let i = 0; i < 245; i += 5) p(i, 65, 1, 1, cream);
  for (const x of [19, 204]) {
    p(x, 49, 9, 30, ink);
    p(x, 48, 9, 1, peach);
    p(x + 6, 50, 2, 28, "#97619a");
  }
  // Opera House shells, overlapping ribbed ceramic sails.
  for (const [base, tip, peak] of [
    [279, 254, 44],
    [303, 278, 26],
    [328, 306, 37],
    [353, 385, 42],
    [332, 369, 52],
    [305, 294, 53],
  ] as const) {
    const side = Math.sign(base - tip);
    for (let i = 0; i < 72 - peak; i += 0.5) {
      const t = i / (72 - peak),
        edge = tip + (base - tip) * t,
        w = 29 * Math.sin(t * Math.PI * 0.62);
      p(edge - Math.max(0, -side * w), peak + i, w + 0.5, 0.5, cream);
      p(edge - Math.max(0, -side * w * 0.45), peak + i, w * 0.45 + 0.5, 0.5, "#8ac7f5");
      p(edge, peak + i, 1, 0.5, ink);
      for (let k = 2; k <= 5; k++) p(edge + (side * w * k) / 5, peak + i, 0.5, 0.5, "#f8bbac");
    }
  }
  p(265, 71, 123, 8, ink);
  p(257, 76, 138, 2, peach);
  for (let x = 268; x < 386; x += 3) p(x, 72, 1.5, 3, cream);
}

function rio(p: Paint): void {
  hill(p, "#81578f", (x) => 53 + 10 * Math.sin(x / 27) + 4 * Math.cos(x / 8));
  hill(p, "#483373", (x) => 68 + 8 * Math.sin(x / 23));
  hill(p, "#252551", (x) => 41 + 0.29 * Math.abs(x - 128) + 2 * Math.sin(x / 5));
  // Corcovado above the favela lights.
  p(122, 39, 12, 5, ink);
  p(126, 16, 4, 5, cream);
  p(113, 22, 30, 2.5, cream);
  p(120, 24, 16, 2, cream);
  for (let j = 0; j < 15; j++) {
    p(125 - j / 10, 24 + j, 6 + j / 5, 1, cream);
    p(128, 24 + j, 2 + j / 7, 1, "#ab87c9");
  }
  for (let i = 1; i < 190; i++)
    p(51 + ((i * 41) % 152), 51 + Math.abs(Math.sin(i)) * 21, 1, 0.5, i % 2 ? peach : cream);
  cityLights(p, 0, 106, 12, "#25466e");
  cityLights(p, 155, 265, 10, "#25466e");
  // Sugarloaf and the aerial cableway.
  hill(
    p,
    "#303167",
    (x) =>
      78 -
      46 * Math.exp(-(((x - 349) / 30) ** 4)) -
      17 * Math.exp(-(((x - 425) / 25) ** 2)) +
      Math.sin(x / 9),
  );
  for (let i = 0; i < 19; i++) p(326 + i * 2.3, 39 + Math.sin(i) * 3, 1, 8 + (i % 6), "#61457c");
  line(p, 350, 30, 440, 61, ink);
  p(344, 30, 13, 3, ink);
  p(397, 46, 1, 4, ink);
  p(393, 49, 9, 6, ink);
  p(394, 50, 7, 2, cream);
  p(394, 53, 7, 1, pink);
}

function singapore(p: Paint): void {
  cityLights(p, 0, 480, 23, "#3d3184");
  // Marina Bay Sands towers and the cantilevered SkyPark.
  for (const x of [96, 135, 174]) {
    for (let j = 0; j < 46; j++) {
      const dx = x - (j * j) / 270;
      p(dx, 33 + j, 23, 1, ink);
      p(dx, 33 + j, 1, 1, cyan);
      if (j % 2 === 0) p(dx + 3, j + 33, 18, 0.5, j % 6 === 0 ? pink : cyan);
      p(x + 11, 33 + j, 2, 1, "#763d94");
    }
  }
  for (let j = 0; j < 7; j++) p(73 + j * 3, 27 + j, 139 - j * 4, 1, j === 0 ? cyan : ink);
  p(76, 28, 133, 1, pink);
  for (let i = 0; i < 11; i++) p(87 + i * 10, 24 + (i % 3), 3, 3, ink);
  for (let i = 0; i < 240; i++) {
    const a = (i * Math.PI) / 120,
      x = 360 + 27 * Math.cos(a),
      y = 45 + 27 * Math.sin(a);
    if (i % 10 === 0) {
      line(p, 360, 45, x, y, "#8673d1");
      p(x - 1, y - 1, 2, 2, pink);
    }
    p(x, y, 1, 1, cream);
  }
  line(p, 360, 45, 347, 78, ink, 2);
  line(p, 360, 45, 373, 78, ink, 2);
  for (const x of [249, 280, 303]) {
    const y = x === 280 ? 38 : 52;
    for (let i = -15; i <= 15; i += 3) line(p, x, 69, x + i, y + Math.abs(i) / 5, pink, 1);
    p(x - 2, 65, 4, 14, ink);
    p(x - 16, y, 32, 2, cyan);
    p(x - 13, y + 3, 26, 1, pink);
  }
}

function sanFrancisco(p: Paint): void {
  hill(p, "#736393", (x) => 61 + 7 * Math.cos(x / 36) + 4 * Math.sin(x / 18));
  cityLights(p, 318, 480, 28, "#463975");
  for (let i = 0; i < 40; i++) p(392 - i / 5, 26 + i, i * 0.4 + 0.5, 1, cream);
  for (let i = 0; i < 56; i++) p((i * 39) % 460, 47 + (i % 25), 18 + (i % 41), 1.5, "#ffebe54f");
  // A vermilion suspension bridge in the coastal fog.
  const red = "#f64461",
    shade = "#711f56";
  for (let x = 0; x < 348; x += 0.5) {
    const d = (x - 167) / 96;
    const y = Math.abs(d) < 1 ? 19 + 36 * (1 - d * d) : 19 + 47 * (Math.abs(d) - 1);
    p(x, y, 0.5, 1.5, red);
    if (x % 5 === 1 && y < 63) p(x, y, 0.5, 64 - y, shade);
  }
  for (const x of [71, 263]) {
    for (const offset of [-6, 4]) {
      p(x + offset, 16, 4, 63, shade);
      p(x + offset, 16, 2.5, 63, red);
      p(x + offset, 15, 2, 1, cream);
    }
    for (let i = 0; i < 5; i++) p(x - 4, 21 + 10 * i, 9, 3, red);
    p(x - 9, 75, 20, 4, ink);
  }
  p(0, 63, 355, 5, shade);
  p(0, 63, 355, 2, red);
  for (let x = 0; x < 355; x += 6) p(x, 62, 1, 1, cream);
  hill(p, ink, (x) => 58 + 0.45 * Math.min(x, Math.abs(353 - x)));
}

function cairo(p: Paint): void {
  hill(p, "#ae526e", (x) => 64 + 3 * Math.sin(x / 12));
  cityLights(p, 320, 480, 15, "#643454");
  for (const [x, h] of [
    [232, 40],
    [108, 56],
    [174, 30],
  ] as const) {
    for (let y = 0; y < h; y += 0.5) {
      p(x - y * 1.1, 78 - h + y, 2.2 * y + 0.5, 0.5, "#6d3559");
      p(x + y * 0.24, 78 - h + y, y * 0.86 + 0.5, 0.5, y % 3 === 0 ? "#fa9852" : "#ffcb70");
      if (y % 3 === 0) p(x - y * 1.1, 78 - h + y, y * 1.34, 0.5, "#8f4054");
      if (y < 4) p(x - y, 78 - h + y, 2 * y + 0.5, 0.5, cream);
    }
  }
  for (const x of [349, 407]) {
    p(x, 37, 6, 42, ink);
    p(x, 37, 1, 42, peach);
    for (let i = 0; i < 11; i++) p(x + 3 - i / 4, 26 + i, 0.5 + i / 2, 1, ink);
    for (const y of [38, 49, 58]) p(x - 2, y, 10, 2, ink);
  }
  p(357, 60, 48, 19, ink);
  for (let y = 0; y < 17; y++) {
    const w = Math.sqrt(289 - (17 - y) ** 2);
    p(381 - w, 44 + y, w * 2 + 1, 1, ink);
    p(381 - w, 44 + y, 1, 1, peach);
  }
  p(381, 39, 1, 6, ink);
  for (let x = 361; x < 403; x += 5) p(x, 65, 2, 6, peach);
  hill(p, "#44203f", (x) => 74 + 3 * Math.cos(x / 30));
}

const views = {
  Sydney: { draw: sydney, sky: ["#322070", "#eb609c", "#ffdd83"], sun: 230, water: "#235786" },
  Rio: { draw: rio, sky: ["#214094", "#ed639b", "#ffb74d"], sun: 241, water: "#126789" },
  Singapore: {
    draw: singapore,
    sky: ["#0a123d", "#3c2895", "#d13999"],
    sun: 270,
    water: "#231756",
  },
  "San Francisco": {
    draw: sanFrancisco,
    sky: ["#452576", "#da669b", "#ffe493"],
    sun: 211,
    water: "#435494",
  },
  Cairo: { draw: cairo, sky: ["#591456", "#f15656", "#ffce72"], sun: 292, water: "#71315c" },
};

export function worldSun(city: WorldCity): number {
  return views[city].sun;
}

export function drawWorldSkyline(ctx: CanvasRenderingContext2D, city: keyof typeof views): void {
  const view = views[city];
  const p: Paint = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    const left = Math.round(x * 2),
      top = Math.round(y * 2);
    ctx.fillRect(
      left / 2,
      top / 2,
      (Math.round((x + w) * 2) - left) / 2,
      (Math.round((y + h) * 2) - top) / 2,
    );
  };
  const sky = ctx.createLinearGradient(0, 0, 0, 79);
  view.sky.forEach((c, i) => sky.addColorStop(i / 2, c));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 480, 79);
  for (let i = 1; i < 108; i++) p((i * 127) % 480, (i * i) % 35, 0.5 + (i % 2), 0.5, cream);
  const r = city === "Singapore" ? 10 : 26;
  for (let i = -r; i <= r; i += 0.5) {
    const w = Math.sqrt(r * r - i * i);
    if (i <= 0 || i % 5 !== 0) p(view.sun - w, 40 + i, w * 2, 0.5, i > 6 ? peach : cream);
  }
  view.draw(p);
  p(0, 78, 480, 19, view.water);
  for (let i = 0; i < 410; i++) {
    const x = (i * 173) % 480,
      y = 78 + ((i * 113) % 19);
    p(
      x,
      y,
      2 + (i % 9),
      0.5,
      Math.abs(x - view.sun) < 20 ? peach : i % 3 === 0 ? "#ff8cda96" : "#66e4ff65",
    );
  }
}

export type WorldCity = keyof typeof views;
export function isWorldCity(city: string): city is WorldCity {
  return Object.hasOwn(views, city);
}

import type { City } from "./circuit-map";

type Paint = (x: number, y: number, w: number, h: number, c: string) => void;
type Prop = (p: Paint) => void;
const ink = "#181334",
  shade = "#423467",
  red = "#f43355",
  gold = "#ffad4b",
  pink = "#ff63ad",
  cyan = "#60efff",
  cream = "#fff2c4",
  jade = "#32c7a8";

function post(p: Paint, height: number): void {
  p(-2, -height, 4, height, ink);
  p(-1, -height, 1, height, shade);
  p(-4, -6, 8, 6, ink);
  p(-5, -2, 10, 2, shade);
}

function ring(p: Paint, y: number, color: string): void {
  for (const sign of [-1, 1]) {
    p(-6, y + sign * 9 - 2, 12, 4, color);
    p(sign * 9 - 2, y - 6, 4, 12, color);
    p(sign * 7 - 2, y - 9, 4, 5, color);
    p(sign * 7 - 2, y + 4, 4, 5, color);
  }
}

function booth(p: Paint): void {
  p(-12, -41, 24, 41, ink);
  p(-11, -43, 22, 41, red);
  p(-8, -45, 16, 2, red);
  p(-5, -46, 10, 1, cream);
  p(-10, -41, 20, 6, ink);
  p(-9, -40, 18, 4, cream);
  p(-9, -34, 18, 30, "#8c1c4e");
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++) p(-8 + j * 6, -33 + i * 5, 4, 4, i + j === 2 ? cyan : shade);
  p(-11, -34, 1, 32, pink);
  p(8, -21, 2, 5, gold);
  p(-11, -3, 22, 1, gold);
}
function roundel(p: Paint): void {
  post(p, 32);
  ring(p, -38, red);
  p(-15, -41, 30, 7, "#15359e");
  p(-12, -38, 24, 1, cream);
  p(8, -40, 2, 5, cream);
}
function lamp(p: Paint): void {
  post(p, 42);
  p(-6, -45, 12, 4, ink);
  p(-8, -57, 16, 13, ink);
  p(-6, -55, 12, 10, gold);
  p(-4, -54, 8, 8, cream);
  p(-1, -56, 2, 12, ink);
  p(-10, -58, 20, 2, ink);
  p(-6, -60, 12, 2, ink);
  p(-3, -62, 6, 2, ink);
  p(-1, -65, 2, 3, gold);
}
function lanterns(p: Paint): void {
  post(p, 58);
  p(-17, -55, 34, 3, ink);
  p(-14, -56, 28, 1, gold);
  for (const x of [-10, 10]) {
    p(x - 1, -52, 2, 31, gold);
    p(x - 4, -48, 8, 18, ink);
    p(x - 6, -46, 12, 14, red);
    p(x - 7, -43, 14, 8, red);
    p(x - 3, -45, 2, 12, pink);
    p(x, -44, 2, 10, cream);
    p(x - 5, -47, 10, 1, gold);
    p(x - 5, -32, 10, 1, gold);
    p(x - 2, -28, 4, 7, red);
  }
}
function neon(p: Paint, fish: boolean): void {
  post(p, 57);
  p(-15, -54, 30, 33, ink);
  p(-13, -52, 26, 29, pink);
  p(-12, -51, 24, 27, ink);
  if (fish) {
    p(-10, -41, 15, 7, cyan);
    p(-7, -43, 9, 11, cyan);
    p(-7, -40, 10, 5, shade);
    p(-7, -40, 2, 2, cream);
    p(5, -40, 3, 5, pink);
    p(8, -43, 2, 11, pink);
  } else {
    p(-9, -38, 18, 3, cyan);
    p(-7, -35, 14, 3, cyan);
    p(-4, -32, 8, 2, cream);
    for (const x of [-5, 0, 5]) {
      p(x, -43, 1, 4, gold);
      p(x + 1, -46, 1, 3, cream);
    }
  }
  p(-9, -27, 18, 1, pink);
}
function pearl(p: Paint): void {
  post(p, 65);
  p(-1, -65, 2, 10, pink);
  for (const y of [-49, -25]) {
    p(-6, y - 7, 12, 14, ink);
    p(-8, y - 4, 16, 8, pink);
    p(-6, y - 5, 12, 10, pink);
    p(-6, y - 1, 12, 2, cream);
    p(-4, y - 4, 3, 2, cream);
  }
  for (const x of [-5, 4]) p(x, -44, 1, 12, cyan);
}
function deco(p: Paint): void {
  post(p, 65);
  for (let i = 0; i < 4; i++) {
    const x = 12 - i * 3,
      y = -38 - i * 7;
    p(-x, y, 2 * x, 35 + i * 7, ink);
    p(-x, y, 1, 35 + i * 7, gold);
    p(x - 1, y, 1, 35 + i * 7, cyan);
    p(-x, y, 2 * x, 1, cream);
  }
  for (let y = -55; y < -5; y += 5) p(-1, y, 2, 3, gold);
}
function spire(p: Paint): void {
  p(-8, -33, 16, 33, "#a32a53");
  p(-9, -34, 18, 3, cream);
  p(-4, -19, 8, 19, ink);
  for (let i = 0; i < 9; i++) p(-9 + i, -35 - i * 2, 18 - i * 2, 2, i % 2 ? jade : "#23737b");
  p(-1, -58, 2, 7, ink);
  p(-5, -59, 10, 2, gold);
  p(-2, -63, 4, 9, gold);
  p(-4, -29, 8, 8, cream);
  p(-1, -28, 1, 4, ink);
  p(0, -25, 3, 1, ink);
}
function fir(p: Paint): void {
  post(p, 29);
  for (let tier = 0; tier < 4; tier++) {
    const size = 8 + tier * 2;
    for (let i = 0; i < size; i++) {
      const y = -58 + tier * 9 + i * 1.5;
      p(-i, y, 2 * i + 1, 2, i < 3 ? cream : "#235467");
      p(-i, y, 2, 2, cyan);
      if (i % 3 === 2) p(i - 1, y, 2, 1.5, tier % 2 ? gold : pink);
    }
  }
}
function pier(p: Paint): void {
  post(p, 36);
  p(-6, -41, 12, 41, ink);
  p(-7, -41, 14, 3, cream);
  p(-4, -37, 2, 35, shade);
  ring(p, -25, cream);
  for (const side of [-1, 1]) {
    p(-3, -27 + side * 9, 6, 4, red);
    p(side * 9 - 2, -28, 4, 6, red);
  }
}
function surfboards(p: Paint): void {
  for (const x of [-7, 6]) {
    const y = x < 0 ? -42 : -35,
      color = x < 0 ? cyan : gold;
    p(x - 5, y, 10, -y, ink);
    p(x - 4, y, 8, -y - 1, color);
    p(x - 3, y - 4, 6, 5, color);
    p(x - 1, y - 6, 2, 3, cream);
    p(x, y - 3, 1, -y + 1, cream);
    for (let i = 0; i < 4; i++) p(x - 4 + i * 2, y + 13 - i, 2, 5, pink);
  }
  p(-15, -12, 30, 3, ink);
  p(-14, -12, 28, 1, cream);
}
function beachFlag(p: Paint): void {
  post(p, 52);
  p(-1, -52, 2, 44, cream);
  for (let i = 0; i < 8; i++) {
    const y = -51 + Math.round(Math.sin(i) * 2);
    p(-i * 2 - 2, y, 2, 10, red);
    p(-i * 2 - 2, y + 10, 2, 10, gold);
  }
}
function palm(p: Paint): void {
  for (let i = 0; i < 17; i++) p(-2 + Math.floor(i / 6), -3 * i - 3, 4, 3, i % 3 ? ink : "#82396d");
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      p(s * i * 2 - 1, -52 - i * 2 + (i * i) / 4, 3, 5, "#094d61");
      p(s * i * 2 - 1, -49 - i + (i * i) / 4, 3, 5, jade);
      p(s * i - 1, -46 + (i * i) / 6, 3, 6, ink);
    }
  p(-4, -49, 7, 3, gold);
}
function parasol(p: Paint): void {
  post(p, 34);
  p(-1, -34, 2, 33, cream);
  for (let i = 0; i < 6; i++) {
    const x = -18 + i * 6;
    p(x, -26, 6, 6, i % 2 === 0 ? gold : jade);
    p(x + 1, -20, 4, 2, ink);
  }
  for (let i = 0; i < 6; i++) p(-3 * (i + 1), -32 + i, 6 * (i + 1), 1, i % 3 === 0 ? cream : jade);
}
function supertree(p: Paint): void {
  post(p, 42);
  for (let i = 0; i < 14; i++) {
    const w = 3 + Math.floor((i * i) / 14);
    p(-w, -30 - i * 2, 2 * w, 2, shade);
    for (const s of [-1, 1]) p(s * w - 1, -30 - i * 2, 2, 2, pink);
    p(-1, -30 - i * 2, 2, 2, cyan);
  }
  p(-17, -57, 34, 3, cyan);
  p(-13, -60, 26, 3, jade);
  p(-8, -62, 16, 2, ink);
  p(-4, -30, 8, 3, pink);
}
function cableCar(p: Paint): void {
  post(p, 42);
  p(-14, -49, 28, 33, ink);
  p(-11, -52, 22, 3, red);
  p(-12, -45, 24, 26, red);
  p(-13, -46, 26, 2, gold);
  for (let i = 0; i < 3; i++) {
    p(-10 + 7 * i, -43, 6, 10, ink);
    p(-9 + 7 * i, -42, 4, 8, cyan);
  }
  p(-12, -32, 24, 2, cream);
  p(-11, -24, 22, 3, ink);
  p(-3, -29, 6, 6, gold);
  p(-2, -28, 4, 4, cream);
}
function obelisk(p: Paint): void {
  p(-10, -6, 20, 6, ink);
  p(-8, -9, 16, 4, gold);
  for (let i = 0; i < 6; i++) {
    const w = 7 - i * 0.5;
    p(-w, -17 - i * 8, w, 8, "#943953");
    p(0, -17 - i * 8, w, 8, peachStone);
    p(1, -15 - i * 8, 2, 1, ink);
    p(2, -14 - i * 8, 1, 3, ink);
  }
  for (let i = 0; i < 5; i++) p(-4 + i, -58 - i * 1.5, 9 - i * 2, 2, cream);
}
const peachStone = "#ffb859";
const props: Partial<Record<City, readonly [Prop, Prop, Prop]>> = {
  London: [booth, lamp, roundel],
  "Hong Kong": [(p) => neon(p, true), lanterns, (p) => neon(p, false)],
  Shanghai: [pearl, deco, lanterns],
  Moscow: [spire, fir, lamp],
  Sydney: [pier, surfboards, beachFlag],
  Rio: [parasol, palm, surfboards],
  Singapore: [supertree, palm, pearl],
  "San Francisco": [cableCar, pier, lamp],
  Cairo: [obelisk, palm, lamp],
};

export function drawEastProp(p: Paint, city: City, index: number, side: number): void {
  const variations = props[city];
  if (!variations) return;
  const variant = Math.abs(index + (side > 0 ? 1 : 0)) % 3;
  const draw = variations[variant] ?? variations[0];
  draw(p);
}

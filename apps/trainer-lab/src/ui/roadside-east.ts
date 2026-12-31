import type { City } from "./circuit-map";

import { prop, type RoadProp } from "./scene-scale";
import type { Paint } from "./road";
import { lanternGlass, lettering, lifeRing, oval } from "./roadside-details";
import { snowyFir } from "./snowy-fir";
import { glint, lampGlow, reflection, tassel } from "./roadside-motion";
import { palm } from "./palm";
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
  p(-1.5, -height, 0.58, height - 6, "#ffceab9c");
  p(-3, -6, 6, 1, gold);
  p(-5, -2, 10, 2, shade);
}

function booth(p: Paint, time: number): void {
  p(-12, -41, 24, 41, ink);
  p(-11, -43, 22, 41, red);
  p(-8, -45, 16, 2, red);
  p(-5, -46, 10, 1, cream);
  p(-10, -41, 20, 6, ink);
  p(-9, -40, 18, 4, cream);
  p(-9, -34, 18, 30, "#8c1c4e");
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++) p(-8 + j * 6, -33 + i * 5, 4, 4, i + j === 2 ? cyan : shade);
  lettering(p, "TELEPHONE", -39.25, 0.5, ink);
  for (let i = 0; i < 3; i++) p(-8 + i * 6, -33, 1, 22, "#ffa4b637");
  p(-11, -34, 1, 32, pink);
  p(8, -21, 2, 5, gold);
  p(-11, -3, 22, 1, gold);
  for (let j = 0; j < 5; j++) {
    p(10 + j, -43 + j * 0.45, 1.2, 40 - j * 0.22, "#941e47");
    p(10 + j, -41 + j * 0.45, 1.2, 5, ink);
    p(10 + j, -44 + j * 0.45, 1.2, 1, red);
  }
  for (let j = 0; j < 6; j++) p(11, -33 + j * 5, 3, 4, ink);
  // Bevelled red metalwork and reflected sky across the panes.
  for (let row = 0; row < 6; row++) {
    const y = -33 + row * 5;
    for (const x of [-8, -2, 4]) {
      p(x, y, 4, 0.65, ink);
      p(x, y + 3.8, 4, 0.48, "#ff7e8b");
      p(x, y + 0.75, 0.6, 3, "#ffc4c862");
    }
    p(11, y + 4, 3, 0.48, red);
  }
  for (let j = 0; j < 12; j++) {
    const x = -8 + j;
    p(x, -12 - j, 1.2, 1, "#7fcbfc65");
    p(x, -18 - j, 1.2, 2, "#8ae3ff42");
  }
  p(8.3, -21, 0.7, 4.6, cream);
  p(-10, -43, 19, 1, pink);
  p(-8, -44, 14, 1, cream);
  // Let the street reflection travel behind the red mullions.
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 3; col++) {
      const x = -8 + col * 6,
        y = -33 + row * 5;
      const edge = 8 + 17 * Math.sin(time * 0.87) - row * 4;
      if (Math.abs(edge - x) < 4) p(x, y + 1, 4, 2, "#ffcf956b");
    }
  glint(p, 9, -21, time * 1.32);
}
function roundel(p: Paint, time: number): void {
  post(p, 32);
  for (let i = 0; i < 22; i++) {
    const y = i * 0.5 + 0.25,
      w = Math.sqrt(121 - y * y),
      hole = Math.sqrt(Math.max(0, 49 - y * y));
    for (const d of [-1, 1]) {
      const color = d < 0 ? red : "#bc2450";
      p(-w, -38 + d * y - 0.25, w - hole, 0.5, color);
      p(hole, -38 + d * y - 0.25, w - hole, 0.5, color);
    }
  }
  p(-15, -41.5, 30, 7, ink);
  p(-15, -41.5, 30, 6, "#15359e");
  p(-15, -41.5, 30, 0.6, "#69bfff");
  lettering(p, "UNDERGROUND", -39.8, 0.59, cream);
  reflection(p, -14, -41, 28, 5, time * 0.83);
  const angle = 0.68 + 0.46 * Math.sin(time * 0.86);
  glint(p, -9 * Math.sin(angle), -38 - 9 * Math.cos(angle), time * 1.64);
}
function lamp(p: Paint, time: number): void {
  post(p, 43);
  lanternGlass(p, 0, -57.5, 1.36);
  lampGlow(p, 0, -50, time * 2.33);
  // A tiny moth circles the warm glass.
  const x = 8.5 * Math.sin(time * 2.46),
    y = -50 + Math.cos(time * 3.85) * 4.3;
  const spread = 0.88 + 0.44 * Math.sin(time * 16);
  p(x - spread, y, spread * 2, 0.86, cream);
  p(x - 0.36, y - 0.5, 0.72, 1.5, gold);
  for (const y of [-43, -40, -11]) {
    p(-3.6, y, 7.2, 2, ink);
    p(-3.2, y, 5.8, 0.8, gold);
    p(-2.5, y + 1, 2, 0.5, cream);
  }
  p(-0.35, -37, 0.65, 25, shade);
}
function lanterns(p: Paint, time: number): void {
  post(p, 58);
  p(-17, -55, 34, 3, ink);
  p(-17, -55, 34, 0.7, gold);
  for (const anchor of [-9, 9]) {
    const phase = time * 2 + anchor * 0.08;
    const x = anchor + Math.sin(phase) * 0.95;
    // The cord is fixed to the crossbar, with the shade swinging beneath.
    for (let row = 0; row < 5; row++)
      p(anchor - 0.65 + ((x - anchor) * row) / 4, -53 + row, 1.3, 1, gold);
    p(x - 0.65, -48, 1.3, 21, gold);
    for (const y of [-48, -32]) {
      p(x - 3.5, y, 7, 2, ink);
      p(x - 3.5, y, 7, 0.65, gold);
    }
    for (let i = -7; i <= 7; i++) {
      const w = 6.95 * Math.sqrt(1 - (i / 8) ** 2);
      p(x - w, -39 + i, 2 * w, 1, "#862248");
      p(x - w + 0.7, -39 + i, w * 1.4, 1, red);
      p(x - w * 0.55, -39 + i, w * 0.6, 1, "#ff8a4d");
      p(x - w * 0.36, -39 + i, w * 0.15, 1, cream);
      p(x - w, -39 + i, w * 2, 0.35, "#7725466b");
    }
    for (const d of [-1, 1]) {
      p(x + d * 2 - 0.5, -46, 1, 0.9, gold);
    }
    oval(p, x, -28, 1.8, 1.8, gold);
    tassel(p, x, -27, phase - 0.6);
    lampGlow(p, x, -39, phase);
  }
  for (let i = -14; i <= 14; i += 4) p(i, -53.5, 1.2, 0.75, pink);
}
function koi(p: Paint, time: number): void {
  // Swept fins, forked tail and backlit scales.
  for (let i = 0; i < 6; i++) {
    p(-5 + i, -46 + i * 0.55, 1, 4, pink);
    p(-4 + i, -34, 1, 3 - i * 0.35, pink);
    const x = 5 + i,
      h = i + 1;
    const tail = -38 + Math.sin(time * 3.2 - i * 0.23) * i * 0.49;
    p(x, tail - h, 1, h * 2, pink);
    p(x, tail - h, 1, 1, cream);
    p(x, tail - 1 - h * 0.35, 1, 2 + i * 0.52, ink);
  }
  for (let i = 0; i < 16; i++) {
    const h = 5.6 * Math.sqrt(1 - ((i - 7.5) / 8) ** 2);
    p(i - 10, -38 - h, 1, 2 * h, cyan);
    p(i - 10, -38 - h + 1, 1, 2 * h - 2, "#246690");
    p(i - 10, -38 - h, 1, 0.65, cream);
  }
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      const x = col * 2.2 - 3 + (row % 2),
        y = -41 + row * 2.4;
      p(x, y, 0.75, 1.75, cyan);
      p(x + 0.75, y + 1, 0.85, 0.75, cyan);
    }
  oval(p, -7, -39, 1.8, 1.8, cream);
  oval(p, -6.7, -39, 0.94, 0.94, ink);
  p(-10, -37, 3, 0.65, pink);
  p(-4.7, -41, 0.8, 6, pink);
  for (let i = 0; i < 3; i++) {
    const a = time * 0.52 + i / 3,
      age = a - Math.floor(a);
    const x = -10 + 3 * age + Math.sin(a * 2 * Math.PI) * 0.8;
    p(x, -41 - 8 * age, 1.2, 1.2, "#8cefffd9");
  }
}
function noodleBowl(p: Paint, time: number): void {
  for (let i = 0; i < 9; i++) {
    p(2 + i * 0.82, -40 - i, 1.25, 1.35, pink);
    p(0.6 + i * 0.62, -40 - i, 1.2, 1.35, cream);
  }
  for (let i = 0; i < 5; i++) {
    const wave = Math.sin(i + time * 3) * 1.4;
    p(-7 + i * 1.88, -44 + wave, 1, 6 - wave, gold);
    p(-7 + i * 1.88, -44 + wave, 2, 0.75, cream);
  }
  for (let i = 0; i < 7; i++) {
    const w = 9 - i * 0.86;
    p(-w, -38 + i, w * 2, 1, cyan);
    p(-w + 1.5, -38 + i, 2 * w - 3, 1, shade);
    p(-w + 0.5, -38 + i, 0.7, 1, cream);
  }
  p(-10, -39, 20, 1.6, cyan);
  for (let i = -6; i < 7; i += 3) p(i, -36, 1.5, 1, pink);
  p(-4, -32, 8, 1.5, cyan);
  p(-4, -30, 8, 1, cream);
}
function neon(p: Paint, time: number, fish: boolean): void {
  post(p, 57);
  p(-15, -54, 30, 33, ink);
  p(-14, -53, 28, 31, "#972061");
  p(-13, -52, 26, 29, pink);
  p(-12, -51, 24, 27, ink);
  p(-13, -52, 0.6, 20, cream);
  p(-12, -52, 12, 0.65, cream);
  for (let j = 0; j < 8; j++) {
    p(-12 + j, -43 - j, 1, 3, "#ffc7da1e");
    p(4 + j, -28 - j, 1, 2, "#75cdff24");
  }
  if (fish) koi(p, time);
  else noodleBowl(p, time);
  for (const x of [-10, 9]) for (const y of [-50, -26]) p(x, y, 1.2, 1.2, gold);
  for (let i = -6; i <= 6; i += 3)
    p(i - 0.9, -27, 1.8, 1, Math.sin(i * 0.72 - time * 3) > 0.5 ? cream : fish ? pink : cyan);
}
function pearl(p: Paint, time: number): void {
  post(p, 65);
  p(-1, -65, 2, 12, pink);
  p(-0.65, -65, 0.55, 11, cream);
  for (const d of [-1, 1]) {
    p(d * 4 - 0.9, -49, 1.8, 28, shade);
    p(d * 4 - 0.9, -49, 0.65, 28, cyan);
    for (let i = 0; i < 16; i++) {
      const x = d * (2.8 + i * 0.25);
      p(x - 1, -16 + i, 2, 1, ink);
      p(x - 0.6, -16 + i, 0.7, 1, cyan);
    }
  }
  for (const y of [-49, -25]) {
    const radius = y === -49 ? 6 : 8;
    for (let i = -radius; i < radius; i++) {
      const w = Math.sqrt(radius ** 2 - (i + 0.5) ** 2);
      p(-w, y + i, 2 * w, 1, "#8c225d");
      p(-w + 0.6, y + i, w * 1.4, 1, pink);
      p(-w * 0.62, y + i, w * 0.54, 1, "#ffbbb8");
      for (const d of [-1, 1]) p(d * w * 0.55 - 0.25, y + i, 0.5, 1, "#76216199");
    }
    p(-radius, y - 1.5, radius * 2, 3, ink);
    for (let i = 1 - radius; i < radius; i += 2)
      p(i - 0.5, y - 0.8, 1.2, 1.6, i % 3 ? cream : cyan);
    p(-radius + 0.5, y - 1.5, 2 * radius - 1, 0.55, gold);
    p(-3, y - radius + 1, 2, 1.5, cream);
    glint(p, -2, y - radius + 2, time * 1.85 + y);
    const beacon = (radius - 2) * Math.sin(time * 1.7 + y);
    p(beacon - 1, y - 1, 2, 2, "#ffffffce");
  }
}
function deco(p: Paint, time: number): void {
  post(p, 65);
  p(-0.8, -65, 0.65, 6, gold);
  for (let i = 0; i < 4; i++) {
    const x = 12 - i * 3,
      y = -38 - i * 7;
    p(-x, y, 2 * x, -y - 3, ink);
    p(-x, y, 1, -y - 3, gold);
    p(x - 1, y, 1, -y - 3, cyan);
    p(-x, y, 2 * x, 1, cream);
    p(-x + 0.5, y + 2, 2 * x - 1, 0.6, gold);
    for (let row = y + 4; row < -6; row += 4) {
      p(-x + 1.3, row, 1, 2, "#d56558");
      p(x - 2.3, row, 1, 2, "#3685ad");
    }
  }
  for (let y = -55; y < -5; y += 5) p(-0.65, y, 1.3, 3, gold);
  const lift = -31 + 23 * Math.sin(time * 0.85);
  p(-1.4, lift - 2, 2.8, 4, "#ffba5859");
  p(-0.95, lift, 1.9, 2, cream);
  glint(p, 0, -63, time * 2.3);
  for (let j = 0; j < 5; j++) {
    const w = 9 - j * 1.6;
    p(-w, -4 - j, 2 * w, 1, shade);
    p(-w, -4 - j, 1, 1, gold);
    p(w - 1, -4 - j, 1, 1, cyan);
  }
  p(-12, -3, 24, 3, ink);
  p(-12, -3, 24, 0.65, gold);
}
function spire(p: Paint, time: number): void {
  const brick = "#b03151",
    snow = "#c3f3ff";
  p(-8, -34, 16, 34, brick);
  p(4, -34, 4, 34, "#79204b");
  for (let i = 0; i < 14; i++) {
    const y = -33 + i * 2.4;
    p(-8, y, 16, 0.45, "#681d464f");
    for (const x of [-7, 3]) p(x + (i % 2), y, 2.2, 0.55, "#f6685e");
  }
  // Recessed arch, dressed stone uprights and inner gate.
  p(-4, -13, 8, 13, ink);
  for (let i = 0; i < 4; i++) {
    p(-4 + i, -14 - i, 8 - i * 2, 1, ink);
    for (const d of [-1, 1]) p(d * (4.5 - i) - 0.6, -14 - i, 1.25, 1.3, cream);
  }
  for (let i = -3; i <= 3; i += 1.5) p(i, -11, 0.5, 11, shade);
  for (const d of [-1, 1]) {
    const x = d * 6.6;
    p(x - 0.8, -32, 1.6, 31, d < 0 ? cream : gold);
    for (const y of [-32, -18, -15, -4]) p(x - 1.4, y, 2.8, 1.3, snow);
    p(x - 1.7, -2, 3.4, 2, shade);
    p(x - 0.65, -38, 1.3, 6, cream);
    p(x - 1.2, -37, 2.4, 1, gold);
  }
  p(-9, -34, 18, 2.2, cream);
  p(-8, -32, 16, 1, shade);
  // Green glazed shingles catch the sky on one face of the roof.
  for (let i = 0; i < 10; i++) {
    const w = 6 - i * 0.58,
      y = -36 - i * 2;
    p(-w, y, 2 * w, 2, "#164062");
    p(-w, y, w, 2, "#1c8784");
    p(-w, y, 0.9, 2, snow);
    p(w - 0.7, y, 0.7, 2, jade);
    for (let x = 1 + (i % 2); x < w - 0.5; x += 2) p(-x, y, 0.8, 0.85, jade);
  }
  p(-0.45, -55, 0.9, 21, gold);
  p(-6, -36, 12, 0.8, cream);
  p(-0.7, -60, 1.4, 6, ink);
  for (const [i, w] of [0.55, 1, 1.5, 4, 3, 2, 2.6, 3].entries()) {
    p(-w, -63 + i, 2 * w, 1, red);
    p(-w, -63 + i, w, 1, gold);
  }
  p(-1, -56, 2, 1, "#765b89");
  oval(p, 0, -25, 6.6, 6.6, gold);
  oval(p, 0, -25, 5.75, 5.75, ink);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    p(Math.sin(a) * 4.7 - 0.48, -25.5 + Math.cos(a) * 4.7, 0.96, 1, cream);
  }
  for (let i = 0; i < 5; i++) {
    p(-0.5 - i * 0.65, -25.5 - i * 0.48, 1, 1, cream);
    p(-0.5 + i * 0.78, -25.5 - i * 0.6, 1, 1, gold);
  }
  const secondHand = (time * Math.PI) / 30;
  for (let i = 0; i < 7; i++)
    p(
      Math.sin(secondHand) * i * 0.69 - 0.34,
      -25.34 - Math.cos(secondHand) * i * 0.69,
      0.68,
      0.68,
      red,
    );
  oval(p, 0, -25, 1, 1, gold);
  glint(p, -0.6, -60, time * 1.73);
}
function winterLamp(p: Paint, time: number): void {
  post(p, 46);
  lanternGlass(p, 0, -57, 1.25);
  lampGlow(p, 0, -50, time * 2);
  for (let i = 0; i < 4; i++) {
    const a = time * 0.38 + i * 0.25,
      fall = a - Math.floor(a);
    const x = (i % 2 ? 1 : -1) * (6.2 + Math.sin(a * 8 + i) * 1.8);
    p(x, -58 + fall * 24, 0.95, 0.95, "#e2ffffce");
  }
  p(-8, -59, 16, 1.5, cream);
  p(-6, -60, 9, 1, cyan);
  for (const x of [-7, -5, 4, 6]) p(x, -58, 0.75, x === -5 ? 4 : 2, "#a1e4ff");
  for (const y of [-42, -39, -12]) {
    p(-3.5, y, 7, 1.5, ink);
    p(-3, y, 5, 0.6, gold);
  }
  for (const d of [-1, 1]) {
    for (let i = 0; i < 6; i++) p(d * (2 + i * 0.8) - 0.6, -30 - i, 1.2, 1.5, ink);
    p(d * 6 - 1, -37, 2, 3, gold);
  }
}
function pier(p: Paint, time: number): void {
  post(p, 36);
  p(-6, -41, 12, 41, ink);
  p(-7, -41, 14, 3, cream);
  p(-4, -37, 2, 35, shade);
  for (let i = 0; i < 5; i++) {
    p(-4 + i * 2, -36 + i, 1, 24 - i, i % 2 ? "#752e55" : shade);
    p(-5, -11 + i * 1.6, 11, 1, i % 2 ? gold : cream);
  }
  p(-7, -2, 14, 2, shade);
  for (let i = -5; i < 6; i += 2) {
    p(i, -38, 1, 22, "#e4825f44");
    p(i, -11, 1, 4, "#88304666");
    p(i + 0.7, -10, 0.7, 4, "#ad48547a");
  }
  p(-6, -40, 12, 1, gold);
  p(-5, -39, 9, 0.5, "#8e414c");
  // The buoy rocks against its post, catching reflected water.
  lifeRing(p, 0, -25 + 0.58 * Math.sin(time * 1.86), 1);
  for (let i = 0; i < 3; i++) {
    const x = -1.6 + Math.sin(time * 2.2 + i * 1.55) * 3.2;
    p(x, -5 - i * 3, 3.2, 0.85, "#83ffff94");
  }
}
function board(p: Paint, x: number, length: number, cool: boolean, time: number): void {
  const rail = cool ? "#157697" : "#be3e58",
    face = cool ? cyan : gold;
  // Half-widths follow the nose, wide point and tucked-in tail.
  for (let i = 0; i < length; i++) {
    const t = (i + 0.5) / length,
      y = i - length;
    const w = 1 + 4.6 * Math.sqrt(1 - (1 - t * 1.78) ** 2);
    p(x - w, y, 2 * w, 1, ink);
    p(x - w + 0.6, y, 2 * w - 1.2, 1, rail);
    p(x - w + 0.85, y, 2 * w - 2.1, 1, face);
    p(x - w + 1, y, 0.66, 1, cream);
  }
  p(x - 0.35, 2 - length, 0.7, length - 3, cream);
  for (let j = -4; j <= 4; j++) {
    const y = 9 - length + (cool ? Math.abs(j) * 0.9 : j * 0.62 + 3);
    p(x + j - 0.5, y, 1, 4, cool ? jade : red);
    p(x + j - 0.5, y + 4, 1, 1.4, cream);
    p(x + j - 0.5, y + 5.4, 1, 2, cool ? ink : pink);
  }
  // Sunset and breaking wave on one board, a lightning bolt on the other.
  if (cool) {
    oval(p, x, -23, 3.45, 3.45, "#ff8057");
    for (let i = -4; i <= 4; i++) {
      const y = -23 + Math.sin(i * 0.72 - time * 2.75);
      p(x + i - 0.5, y, 1, 4, rail);
      p(x + i - 0.5, y, 1, 1, cream);
      p(x + i - 0.5, y + 2.5, 1, 1.5, ink);
    }
  } else {
    for (let i = 0; i < 5; i++) {
      p(x - 0.5 - i * 0.55, -22 + i, 3, 1, ink);
      p(x + 0.5 - i * 0.65, -18 + i, 3 - i * 0.55, 1, ink);
    }
  }
  p(x - 2.9, -7, 5.8, 5.8, rail);
  for (let i = 0; i < 3; i++) p(x - 2, -6 + i * 1.5, 4, 0.6, ink);
}
function surfboards(p: Paint, time: number): void {
  for (const x of [-13, 11]) p(x, -16, 2, 16, ink);
  board(p, -6.5, 48, true, time);
  board(p, 6, 41, false, time);
  for (const x of [-6.5, 6]) {
    const y = -27 + Math.sin(time * 1.32 + x * 0.12) * 7;
    for (let i = 0; i < 7; i++) p(x - 3.5 + i, y - i * 0.65, 1, 1.9, "#fffdeb88");
  }
  p(-15, -12, 30, 3.5, ink);
  p(-14, -12, 28, 1.8, "#9a4862");
  p(-14, -12, 28, 0.6, gold);
  for (const x of [-13, 0, 12]) p(x, -11.3, 1, 1, cream);
}
function beachFlag(p: Paint, time: number): void {
  post(p, 52);
  p(-1, -52, 1.6, 44, cream);
  oval(p, 0, -52, 1.65, 1.65, gold);
  for (let i = 0; i < 15; i++) {
    const a = i * 0.52 - time * 2.6,
      x = -i - 2,
      y = -50 + Math.sin(a) * i * 0.16;
    const fold = Math.cos(a);
    p(x, y, 1, 10, fold > 0.4 ? "#bc2850" : red);
    p(x, y + 10, 1, 10, fold > 0.4 ? "#e76a3a" : gold);
    p(x, y, 1, 0.8, "#ffac95");
    p(x, y + 19, 1, 1, "#d4634f");
    if (fold < -0.5) p(x, y, 1, 20, "#fff9cc36");
  }
  for (const y of [-49, -32]) p(-2.5, y, 3.5, 1, ink);
}
function parasol(p: Paint, time: number): void {
  p(-1.4, -33, 2.8, 33, ink);
  p(-0.9, -33, 1, 33, cream);
  p(-0.1, -27, 0.9, 27, "#b86854");
  p(-2, -12, 4, 2, ink);
  p(-2, -12, 4, 0.65, gold);
  oval(p, 0, -1, 4, 1, shade);
  for (const d of [-1, 1])
    for (let i = 0; i < 11; i++) p(d * i - 0.6, -12 - i * 0.71, 1.25, 1.1, "#693857");
  // Each cut of cloth has a shaded return and a scallop at the hem.
  const cuts = [-18, -14, -7, 1, 9, 15, 18];
  for (let panel = 0; panel < 6; panel++) {
    const left = cuts[panel] ?? 0,
      right = cuts[panel + 1] ?? 0;
    const bright = panel % 2 === 1;
    const shadow = bright ? "#cd4a46" : "#145976";
    for (let i = 0; i < 13; i++) {
      const t = Math.sqrt((i + 0.4) / 13),
        x = left * t,
        w = (right - left) * t;
      p(x, -32 + i, w + 0.16, 1, bright ? gold : jade);
      p(x, -32 + i, Math.min(0.85, w), 1, bright ? cream : cyan);
      p(x + w * 0.74, -32 + i, w * 0.26, 1, bright ? "#f4823d" : "#1b9097");
    }
    for (let x = left; x < right; x++) {
      const flutter = 0.95 * Math.sin(time * 3 - x * 0.28) + 0.35 * Math.sin(time * 4.3 - x * 0.6);
      const drop = Math.sin((Math.PI * (x - left + 0.5)) / (right - left)) * (2.6 + flutter);
      p(x, -19, 1, 2 + drop, shadow);
      p(x, -19, 1, 1 + drop, bright ? "#ff9257" : "#127f85");
      p(x, -18 + drop, 1, 0.65, cream);
    }
    p(left, -20, right - left, 1, cream);
  }
  oval(p, 0, -32.6, 1.5, 1.4, cream);
}
function supertree(p: Paint, time: number): void {
  // Planting wraps around the central column beneath the branching steel.
  for (let i = 0; i < 14; i++) {
    const y = -42 + i * 3,
      w = 3.5 + Math.abs(i - 7) * 0.43;
    p(-w, y, 2 * w, 3, ink);
    p(-w, y, w * 1.4, 3, "#134964");
    p(-w, y, 1.5, 3, jade);
    p(-2 + Math.sin(i) * 2, y, 2.5, 2, i % 3 ? jade : cyan);
    p(0.5 + Math.sin(i) * 2, y + 1, 1.6, 1.5, i % 2 ? pink : shade);
    for (const d of [-1, 1]) p(d * (w - 1) - 0.45, y, 0.9, 3, "#df67ac");
  }
  for (let i = 0; i < 13; i++) {
    const w = 4 + 11.8 * (i / 12) ** 2,
      y = -31 - i * 2;
    p(-w, y, 2 * w, 2, shade);
    for (const d of [-1, 1]) {
      p(d * w - 0.85, y, 1.7, 2, pink);
      p(d * w * 0.56 - 0.65, y, 1.3, 2, "#b57bc8");
      p((d * w * (i % 6)) / 6 - 0.5, y, 1, 2, "#ffa5bd");
    }
    p(-0.55, y, 1.1, 2, cyan);
    const wave = 0.5 + 0.5 * Math.sin(time * 2.72 - i * 0.44);
    for (const d of [-1, 1]) p(d * w * 0.56 - wave, y, 0.5 + wave * 2, 2, "#fdfcffad");
  }
  for (const x of [-14, -9, -4, 1, 6, 11]) {
    oval(p, x, -57, 3, 3 + Math.cos(x), jade);
    p(x - 1, -60, 2, 1, cyan);
    p(x + 1, -58, 1.5, 3, "#195678");
  }
  oval(p, -2, -59, 5, 3, ink);
  p(-17, -56, 34, 2, ink);
  p(-17, -56, 34, 0.75, cyan);
  for (let i = -15; i <= 15; i += 3)
    p(i, -54.8, 1.2, 1.3, Math.cos(time * 2 - i * 0.35) > 0 ? cream : pink);
  p(-6, -32, 12, 3, ink);
  p(-6, -32, 12, 1, pink);
  p(-7, -2, 14, 2, shade);
  p(-7, -2, 14, 0.6, cyan);
}
function gardenLanterns(p: Paint, time: number): void {
  post(p, 63);
  for (const y of [-50, -24]) {
    const phase = time * 1.8 + y;
    p(-3, y - 10, 6, 20, ink);
    p(-4, y - 9, 8, 1, gold);
    for (let i = -7; i <= 7; i++) {
      const w = 8 * Math.sqrt(1 - (i / 8) ** 2);
      p(-w, y + i, w * 2, 1, "#982358");
      p(-w + 0.6, y + i, w * 1.52, 1, red);
      p(-w * 0.6, y + i, w * 0.82, 1, "#ff8545");
      p(-w * 0.32, y + i, w * 0.34, 1, Math.sin(phase) > 0.25 ? cream : gold);
      if (i % 2 === 0) p(-w, y + i, w * 2, 0.45, "#66134a70");
    }
    for (const x of [-5, 0, 5]) {
      p(x - 0.5, y - 1, 1, 3, cream);
      p(x - 1.4, y, 2.8, 1, cream);
    }
    p(-4, y + 8, 8, 1, gold);
    for (const d of [-1, 1]) {
      const x = 4 * d;
      p(x - 0.5, y + 8, 1, 3, gold);
      tassel(p, x, y + 11, phase + d * 0.3);
    }
  }
  oval(p, 0, -62, 2, 2, gold);
}
function cableCar(p: Paint, time: number): void {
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
  p(-12, -46, 24, 0.86, cream);
  for (const x of [-10, -3, 4]) {
    p(x + 1, -42, 4, 1.5, shade);
    p(x + 1, -41, 1, 4, cream);
    p(x, -27, 2, 1, gold);
  }
  for (const d of [-1, 1]) {
    p(d * 11 - 0.5, -43, 1, 22, "#90213d");
    p(d * 12 - 0.5, -42, 1, 17, cream);
    p(d * 7.5 - 3, -29, 6, 4, "#9b2344");
    for (let i = 0; i < 3; i++) p(d * 7.5 - 2, -28.5 + i, 4, 0.5, gold);
  }
  oval(p, 0, -26, 4, 4, ink);
  oval(p, 0, -26, 3.45, 3.45, gold);
  oval(p, 0, -26, 2.6, 2.6, cream);
  p(-1.5, -27.5, 2, 1.5, "#ffffff");
  for (const x of [-9, -2, 5]) {
    p(x, -36, 4, 2, "#3586ae");
    for (let i = 0; i < 4; i++) p(x + i, -37 - i, 1, 1.4, cream);
  }
  for (const x of [-10, 6]) {
    p(x, -20, 4, 2, shade);
    p(x, -19, 1, 2, cream);
    p(x, -45, 3, 1, cream);
  }
  p(-8, -50, 16, 2, ink);
  for (let j = 0; j < 5; j++) p(-7 + j * 3, -50, 2, 1, gold);
  p(-12, -33, 24, 1, shade);
  p(-11, -22, 22, 0.66, gold);
  for (const x of [-9, -2, 5]) reflection(p, x, -42, 4, 8, time * 1.6 + x * 0.13);
  glint(p, 0, -26, time * 2.2);
}
// Carved sun, ankh and water motifs, five pixels across.
const seals = [
  [14, 17, 21, 17, 14, 0, 31],
  [4, 10, 10, 4, 31, 4, 4],
  [0, 10, 21, 0, 10, 21, 0],
];
function obelisk(p: Paint, time: number): void {
  p(-10, -6, 20, 6, ink);
  p(-10, -5, 20, 0.82, gold);
  p(-9, -3, 18, 1.4, shade);
  p(-8, -9, 16, 4, gold);
  for (let i = 0; i < 6; i++) {
    const w = 7 - i * 0.5;
    p(-w, -17 - i * 8, w, 8, "#943953");
    p(0, -17 - i * 8, w, 8, peachStone);
    const y = -16 - i * 8;
    p(-w, y, 0.52, 7, "#d86c56");
    p(0, y, 0.5, 7, cream);
    p(w - 0.6, y, 0.6, 7, gold);
    p(-w, y + 6.5, 2 * w, 0.5, "#7f305157");
    p(-w + 1, y + 2, 1.8, 0.5, "#ffad6959");
    p(1.2, y, 3, 6, "#ad4e4f77");
    const seal = seals[i % 3];
    seal?.forEach((row, j) => {
      for (let k = 0; k < 5; k++)
        if (row & (1 << k)) p(1.4 + 0.53 * k, y + 0.5 + j * 0.74, 0.54, 0.75, "#572340");
    });
  }
  for (let i = 0; i < 8; i++) {
    const w = 4.5 - i * 0.55;
    p(-w, -58 - i, w, 1, "#c35e44");
    p(0, -58 - i, w, 1, cream);
    p(-0.45, -58 - i, 0.45, 1, gold);
  }
  p(-4.5, -57, 9, 0.65, gold);
  p(-8, -8.5, 8, 3.5, "#bf504a");
  p(-8, -9, 16, 0.65, cream);
  glint(p, 0, -58, 1.35 * time);
  // Wind carries little trails of sand past the base.
  for (let i = 0; i < 6; i++) {
    const a = time * 0.4 + i * 0.37,
      drift = a - Math.floor(a);
    const x = 17 * drift - 9.5;
    p(x, -4 - i * 1.4 - Math.sin(drift * Math.PI) * 2.2, 1.2 + (i % 2) * 0.75, 0.6, "#ffe99abd");
  }
}
const peachStone = "#ffb859";
const streetLamp = prop(lamp, 65, 20, 3.15);
const pairedLanterns = prop(lanterns, 58, 34, 2.42);
const boards = prop(surfboards, 48, 30, 2.08);
const palmTree = prop(palm, 67, 40, 5.6);
const globe = prop(pearl, 65, 16, 2.72);
const dock = prop(pier, 41, 22, 1.37);
const props: Partial<Record<City, readonly [RoadProp, RoadProp, RoadProp]>> = {
  London: [
    prop(booth, 46, 32, 2.5, { inset: 4, base: 1, top: 41, depth: 1.15, shade: shade, trim: red }),
    streetLamp,
    prop(roundel, 49, 30, 2.16),
  ],
  "Hong Kong": [
    prop((p, t) => neon(p, t, true), 57, 30, 2.24, {
      inset: 0,
      base: 21,
      top: 54,
      depth: 0.5,
      shade: shade,
      trim: pink,
    }),
    pairedLanterns,
    prop((p, t) => neon(p, t, false), 57, 30, 2.24, {
      inset: 0,
      base: 21,
      top: 54,
      depth: 0.5,
      shade: shade,
      trim: pink,
    }),
  ],
  Shanghai: [
    globe,
    prop(deco, 65, 24, 2.5, { inset: 0, base: 3, top: 38, depth: 0.6, shade: ink, trim: gold }),
    pairedLanterns,
  ],
  Moscow: [prop(spire, 63, 18, 3.1), prop(snowyFir, 58, 28, 4.35), prop(winterLamp, 65, 20, 3.15)],
  Sydney: [dock, boards, prop(beachFlag, 52, 32, 2.68)],
  Rio: [prop(parasol, 34, 36, 2.22), palmTree, boards],
  Singapore: [prop(supertree, 62, 34, 4.42), palmTree, prop(gardenLanterns, 65, 16, 2.72)],
  "San Francisco": [
    prop(cableCar, 52, 28, 2.33, {
      inset: 0,
      base: 16,
      top: 49,
      depth: 1.2,
      shade: ink,
      trim: gold,
    }),
    dock,
    streetLamp,
  ],
  Cairo: [prop(obelisk, 65, 20, 3.85), palmTree, streetLamp],
};
export function eastProp(city: City, index: number, side: number): RoadProp | undefined {
  return props[city]?.[Math.abs(index + (side > 0 ? 1 : 0)) % 3];
}

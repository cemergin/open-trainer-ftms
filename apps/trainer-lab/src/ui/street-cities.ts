import { libre } from "./cdmx-street";
import { tea, pizza, magpie } from "./street-animals";
import { person, arm } from "./street-people";
import { prop, type RoadProp } from "./scene-scale";
import type { Paint } from "./road";
import type { City } from "./circuit-map";
import { burnBarrel } from "./burn-barrel";
import { lettering } from "./roadside-details";
import { billboard } from "./street-ads";
import {
  ink,
  shade,
  cream,
  gold,
  pink,
  aqua,
  teal,
  rust,
  line,
  box,
  cycle,
  disk,
  glass,
  stand,
  offset,
  wheel,
} from "./street-ink";

function crypto(p: Paint, t: number): void {
  box(p, -16, -45, 32, 45, teal);
  p(-14, -42, 1, 37, aqua);
  p(12, -41, 3, 39, "#0b4669");
  p(12, -40, 0.5, 37, "#80d0cb");
  box(p, -16, -4, 32, 4, shade);
  for (let i = 0; i < 6; i++) p(-12 + i * 1.5, -6, 0.75, 2, ink);
  for (let i = 0; i < 5; i++) p(13, -15 + i * 2, 1.5, 0.75, ink);
  box(p, -18, -46, 36, 10, shade);
  lettering(p, "CRYPTO", -44, 1.2, gold);
  p(-14, -35, 27, 20, ink);
  for (let i = 0; i < 5; i++) p(-11 + i * 5, -34, 0.5, 18, "#2e3252");
  for (let i = 0; i < 11; i++)
    p(-12 + i * 2, -18 + (i % 3) * 0.5, 1.25, 2 - (i % 3) * 0.5, "#436f87");
  for (let i = 0; i < 4; i++) p(-13, -32 + i * 5, 26, 0.5, shade);
  const progress = cycle(t / 3);
  for (let i = 0; i < 24 * progress; i++) {
    const crash = i > 17;
    const y = crash ? -33 + 3 * (i - 17) : -19 - i * 0.79 + 1.4 * Math.sin(i);
    p(i - 13, y, 1.5, crash ? 3 : 2, crash ? pink : aqua);
  }
  glass(p, -13.5, -34.5, 26, 19);
  box(p, -14, -14, 27, 6, "#7a7297");
  p(-12, -9, 20, 0.6, teal);
  p(-8, -11, 11, 0.5, aqua);
  p(-9, -12, 18, 1, ink);
  for (let i = 0; i < 3; i++) p(4 + 3 * i, -6, 2, 2, cream);
  if (progress > 0.78) lettering(p, "SELL", -29, 1.3, pink);
}

function overtime(p: Paint, t: number): void {
  box(p, -21, -41, 24, 41, rust);
  box(p, -19, -39, 20, 21, "#ffdc9e");
  p(1, -38, 1, 35, "#5e254a");
  for (let i = 0; i < 4; i++) p(-18, -3 + i * 0.5, 12, 0.3, ink);
  for (const y of [-31, -22]) p(-18, y, 18, 1.5, "#4d345b");
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 4; j++) {
      const x = -17 + j * 4,
        y = -37 + i * 9;
      p(x, y, 3, 6, [teal, rust, pink, shade][(i + j) % 4] ?? teal);
      p(x, y, 3, 0.65, ink);
      p(x + 0.5, y, 1.75, 0.5, cream);
      p(x, y + 2, 3, 1.65, cream);
      p(x + 2, y + 0.5, 0.75, 5, "#34133666");
      p(x + 0.25, y + 0.5, 0.5, 4, "#fffad780");
      p(x, y + 6, 3, 1, ink);
    }
  glass(p, -18, -38, 18, 19);
  p(-18, -16, 11, 4, ink);
  for (let i = 0; i < 3; i++) p(-17 + i * 3, -15, 2, 1.5, i === 1 ? pink : gold);
  p(-3, -13, 2, 5, shade);
  p(-2.5, -13, 0.7, 4, cream);

  p(-4, -16, 4, 2, aqua);
  p(-17, -9, 15, 5, ink);
  p(-16, -8, 13, 1, "#555172");
  const sleep = cycle(t / 4);
  const man = offset(p, 10, 0);
  arm(man, 3, -21, 4, -13, shade);
  person(man, shade, Math.min(4, sleep * 6));
  arm(man, -4, -21, -6, -12, shade);
  line(man, 1, -21, 1.5, -16, 1.2, pink);
  box(man, -10, -12, 9, 10, "#693650");
  man(-7, -13, 3, 1, ink);
  man(-9, -9, 7, 0.5, ink);
  man(-6.5, -9, 2, 1.5, gold);
  man(-1, -17, 1, 0.5, cream);
  man(-1, -15, 1, 0.5, cream);
  if (sleep > 0.4) lettering(offset(man, 6, 0), "Z", -34 - 10 * sleep, 1.2, cream);
}

function influencer(p: Paint, t: number): void {
  const pose = Math.floor(cycle(t * 0.625) * 2);
  const star = offset(p, -9, 0);
  person(star, pink, pose);
  arm(star, -5, -21, -10, -32 + 17 * pose, pink);
  arm(star, 5, -21, 9, -16 - 12 * pose, pink);
  disk(star, -4, -31, 2, 2, shade);
  star(-3, -29.25, 8, 1.8, ink);
  star(2, -29.5, 2, 0.6, aqua);
  star(-4, -32.25, 3, 0.75, pink);
  star(-2, -30, 3, 1, aqua);
  for (const dx of [-8, 8]) line(p, 10, -13, 10 + dx, -1, 1.25, ink);
  p(9, -27, 2, 26, ink);
  p(9.5, -20, 0.5, 18, "#d3cbe9");
  disk(p, 10, -30, 12, 12, ink, 3);
  disk(p, 10, -30, 11.5, 11.5, pose ? cream : aqua, 2);
  disk(p, 10, -30, 10.5, 10.5, "#ffffff", 0.65);
  p(9, -25, 2, 6, shade);
  box(p, 6, -36, 7, 12, shade);
  glass(p, 7, -35, 5, 9);
  disk(p, 9, -33, 1.5, 1.5, ink);
  p(8.5, -34, 1, 1, aqua);
  p(8, -27, 3, 0.5, cream);
}

function canal(p: Paint, t: number): void {
  box(p, -24, -17, 48, 17, teal);
  const bike = offset(p, 0, Math.min(-8, -25 + cycle(t / 4) * 23));
  for (const x of [-13, 13]) wheel(bike, x, 0, 8, true);
  bike(-18, -10, 11, 1, ink);
  line(bike, -17, -9, -13, 0, 1, ink);
  line(bike, -12, -9, -5, -12, 1, ink);
  for (const x of [-13, 0]) line(bike, x, 0, -5, -12, 2, pink);
  line(bike, -13, 0, 0, 0, 2, pink);
  line(bike, 0, 0, 8, -11, 2, pink);
  line(bike, -5, -11, 8, -11, 2, pink);
  line(bike, 13, 0, 7, -16, 2, gold);
  line(bike, -13, 0, -5, -12, 0.65, "#ffca9c");
  line(bike, -5, -12, 8, -12, 0.55, cream);
  disk(bike, 0, 0, 2.5, 2.5, ink, 1);
  line(bike, -2, 2, 2, -2, 0.75, cream);
  bike(-4, 2, 3, 1, ink);
  bike(1, -3, 3, 1, ink);
  bike(-9, -14, 7, 2, ink);
  bike(-9, -14, 4, 0.6, "#c78077");
  bike(5, -17, 8, 2, ink);
  p(-23, -16, 46, 15, "#185988d9");
  p(-23, -10, 46, 9, "#28265566");
  for (let i = 0; i < 29; i++) {
    const x = -21 + ((i * 7) % 40) + 1.5 * Math.sin(t * 3 + i);
    p(x, -15 + ((i * 11) % 13), 1 + (i % 4), 0.5, i % 2 ? "#77d5dd" : "#869cd1");
  }
  for (let i = 0; i < 7; i++) p(-21 + i * 6, -16 + (i % 3) * 4 + Math.sin(t * 3 + i), 5, 1, aqua);
  for (let i = 0; i < 3; i++) disk(p, 12 + i * 3, -14 - 10 * cycle(t + i * 0.3), 1, 1, cream);
}
function column(p: Paint, t: number): void {
  box(p, -10, -44, 20, 42, cream);
  for (let i = -8; i < 10; i += 4) p(i, -40, 2, 37, "#bd8891");
  box(p, -15, -48, 30, 8, cream);
  box(p, -14, -6, 28, 6, cream);
  for (let i = 0; i < 4; i++) {
    const y = -48 + i * 2;
    p(-14 + i, y + 0.5, 28 - i * 2, 0.5, "#885379");
    p(-14 + i, y + 1, 28 - i * 2, 0.5, cream);
  }
  for (const x of [-10, 10]) {
    disk(p, x, -42, 3.5, 3.5, "#a06d80");
    disk(p, x, -42, 3, 3, cream);
    disk(p, x, -42, 2, 2, "#ae7985", 0.75);
    p(x - 0.5, -42.5, 1, 1, shade);
  }
  for (let x = -8; x < 10; x += 4) p(x + 1.5, -16, 0.6, 10, "#946477");
  p(-12, -5, 24, 1, "#ad7f82");
  p(-12, -3, 24, 0.5, "#986582");
  box(p, -12, -36, 24, 19, teal);
  p(-10, -34, 20, 10, ink);
  lettering(p, "ATM", -32, 1.3, aqua);
  glass(p, -10, -34, 20, 10);
  p(-8, -22, 16, 3, ink);
  p(-7, -22, 14, 0.5, aqua);
  const len = cycle(t / 3) * 26;
  for (let i = 0; i < len; i++) {
    const x = -4 + Math.sin(i * 0.5 + t * 4) + Math.max(0, i - 18);
    p(x, Math.min(-2, i - 21), 9, 1.3, cream);
    p(x + 8, Math.min(-2, i - 21), 1, 1.3, "#c7878a");
    if (i % 2 === 0) {
      p(x + 1, Math.min(-2, i - 21), 2 + (i % 3), 0.5, shade);
      p(x + 6, Math.min(-2, i - 21), 1.5, 0.5, shade);
    }
  }
}

function scooter(p: Paint, t: number): void {
  for (const x of [-13, 13]) wheel(p, x, -6, 6);
  line(p, -13, -8, 9, -8, 6, ink);
  line(p, -13, -8, 9, -8, 4, pink);
  line(p, 13, -6, 6, -24, 4, ink);
  line(p, 13, -6, 6, -24, 2, aqua);
  box(p, -20, -16, 22, 9, teal);
  p(2, -25, 9, 2, ink);
  line(p, 7, -23, 4, -29, 1, ink);
  disk(p, 3, -29, 2.5, 1.75, ink);
  p(1.5, -30, 3, 1, cream);
  p(-20, -15, 19, 1, cream);
  p(-20, -14, 2, 2, pink);
  for (let i = 0; i < 4; i++) p(-14 + i * 2, -13, 1, 2, ink);
  box(p, -19, -6, 11, 3, shade);
  line(p, 8, -11, 15, -12, 2, pink);
  line(p, 15, -12, 19, -9, 2, pink);
  line(p, 7, -20, 11, -9, 3, teal);
  line(p, 8, -19, 11, -11, 0.75, aqua);
  disk(p, 10, -21, 3, 2, cream);
  for (let i = 0; i < 4; i++) {
    const x = -10 + Math.sin(t * 5) * i * 1.4;
    box(p, x - 9, -24 - i * 8, 18, 9, i % 2 ? rust : gold);
    p(x - 2, -23 - i * 8, 4, 7, cream);
    const y = -24 - i * 8;
    p(x + 3, y + 3, 4, 4, "#ebdbc1");
    for (let j = 0; j < 3; j++) p(x + 3.5 + j, y + 4, 0.5, 2, ink);
    p(x - 7, y + 4, 4, 0.65, "#99454a");
    p(x - 7, y + 5.5, 2, 0.65, rust);
    p(x - 1, y + 2, 0.75, 5, "#c89368");
  }
}

function protest(p: Paint, t: number): void {
  person(p, teal);
  disk(p, -1, -33, 5, 1.75, rust);
  p(-3, -35.5, 2, 1, ink);
  for (let i = 0; i < 4; i++) p(-3, -22 + i * 2, 6, 0.7, cream);
  for (let y = -45; y < -34; y++) {
    const x = 10 + Math.sin(t * 5 + y * 0.5);
    p(x, y, 4, 1, "#545def");
    p(x + 4, y, 4, 1, cream);
    p(x + 8, y, 4, 1, pink);
    p(x + 2, y, 1, 1, "#ffffcb55");
    p(x + 6, y, 2, 1, "#411b474f");
  }
  p(9, -46, 2, 34, ink);
  p(10, -45, 0.5, 31, gold);
  p(-5, -33, 8, 0.6, "#f28478");
  const x = -14 + 3 * Math.sin(t * 5);
  line(p, -8, -22, x, -39, 6, ink);
  line(p, -8, -22, x, -39, 4, gold);
  for (let i = 0; i < 3; i++) p(x + ((i + 1) * (-8 - x)) / 4 - 1, -36 + i * 4, 3, 1, cream);
  arm(p, -4, -21, -9, -25, teal);
  arm(p, 5, -21, 10, -25, teal);
  box(p, -19, -13, 38, 8, rust);
  for (let i = -16; i < 16; i += 8) line(p, i, -7, i + 4, -11, 3, cream);
  p(-18, -12, 36, 0.65, cream);
  p(-18, -7, 36, 1, "#33143d88");
  for (const leg of [-15, 12]) {
    box(p, leg, -6, 3, 6, shade);
    p(leg - 0.85, -10, 1.5, 1.5, ink);
    p(leg - 0.85, -10, 0.75, 0.75, cream);
  }
}

function luxury(p: Paint, t: number): void {
  const flip = cycle(t / 3);
  billboard(p, cream);
  for (const side of [-1, 1]) {
    const x = side * 19;
    p(x - 2, -34, 5, 14, "#574773");
    p(x - 1, -36, 3, 2, shade);
    p(x, -38, 0.5, 2, gold);
    for (let j = 0; j < 5; j++) {
      p(x - 1.5, -33 + j * 2.5, 1, 1, gold);
      p(x + 0.5, -33 + j * 2.5, 1, 1, cream);
    }
  }
  lettering(p, "LUXURY", -36, 1.2, cream);
  lettering(p, "FLATS", -29, 1, cream);
  lettering(p, flip < 0.5 ? "£2M" : "SOLD", -23, 1.3, flip < 0.5 ? gold : pink);
  if (Math.abs(flip - 0.5) < 0.08) p(-24, -24 + (flip - 0.42) * 50, 48, 3, shade);
}

function studio(p: Paint, t: number): void {
  box(p, -18, -43, 36, 43, rust);
  box(p, -16, -41, 32, 37, shade);
  for (const x of [-13, -4, 5]) {
    box(p, x, -38, 9, 10, teal);
    p(x + 5, -32, 1, 2, gold);
    p(x + 1, -36, 1, 5, "#8ed5ce85");
  }
  for (let y = -28; y < -18; y += 3) for (let x = -14; x < 14; x += 4) p(x, y, 3.5, 2.5, "#aa7388");
  p(-14, -28, 28, 0.7, "#ffe099");
  box(p, 3, -22, 7, 5, rust);
  p(9, -22, 4, 1, ink);
  p(5, -24, 0.75, 2, cream);
  p(-14, -19, 28, 1, ink);
  box(p, -14, -18, 28, 13, cream);
  box(p, 1, -16, 10, 10, shade);
  p(-7, -17, 0.75, 10, shade);
  for (const x of [-10, -5]) p(x, -15, 2, 0.75, ink);
  box(p, 2, -14, 8, 6, ink);
  p(3, -13, 6, 0.5, cream);
  for (let j = 0; j < 3; j++) p(3 + 2 * j, -15, 1, 1, pink);
  p(-11, -23, 2, 6, aqua);
  p(-10, -23, 4, 2, aqua);
  // Rotate a rigid mattress about the hinge. Paint the continuous outline
  // first so neighbouring sections cannot cover the fabric as the bed folds.
  const angle = (Math.PI / 2) * Math.min(1, Math.max(0, 0.5 + Math.sin(t * 2)));
  const dx = Math.cos(angle),
    dy = -Math.sin(angle);
  const tipX = -11 + 22 * dx,
    tipY = -11 + 22 * dy;
  line(p, -11, -11, tipX, tipY, 7, ink);
  line(p, -11, -11, tipX, tipY, 5.5, pink);
  line(p, -11, -11, -11 + 5 * dx, -11 + 5 * dy, 5, cream);
  line(p, -11 - 2 * dy, -11 + 2 * dx, tipX - 2 * dy, tipY + 2 * dx, 1, rust);
  line(p, -11 + 2 * dy, -11 - 2 * dx, tipX + 2 * dy, tipY - 2 * dx, 0.65, cream);
  for (let i = 9; i <= 21; i += 4) p(-11 + i * dx, -11 + i * dy, 1, 0.75, "#a14366");
  disk(p, -11, -11, 1.25, 1.25, shade);
  p(-11.5, -11.5, 1, 1, cream);
}

function crane(p: Paint, t: number): void {
  box(p, -23, -44, 6, 44, gold);
  box(p, -24, -48, 48, 6, gold);
  for (let i = 0; i < 6; i++) line(p, -20 + i * 7, -47, -17 + i * 7, -44, 1, rust);
  for (let i = 0; i < 6; i++) {
    const y = -41 + i * 6;
    p(-22, y, 4, 5, shade);
    line(p, -22, y, -18.5, y + 4, 0.75, gold);
    line(p, -22, y + 4, -18.5, y, 0.75, cream);
  }
  box(p, -22, -43, 10, 7, gold);
  p(-20, -42, 7, 4, ink);
  p(-19, -41, 4, 2, aqua);
  p(11, -43, 4, 1.5, rust);
  const h = Math.floor(cycle(t / 4) * 6);
  for (const x of [-15, 5]) {
    box(p, x, -6, 16, 6, shade);
    for (let i = 0; i < (x < 0 ? 6 : h); i++) {
      box(p, x, -11 - i * 5, 16, 6, teal);
      for (let j = 0; j < 3; j++) p(x + 2 + 4 * j, -9 - i * 5, 2, 2, (i + j) % 3 ? cream : aqua);
      p(x + 12, -10 - i * 5, 2, 4, "#2e385f");
      p(x + 1, -10 - i * 5, 12, 0.5, "#bceaf2");
    }
  }
  for (const x of [11, 14]) p(x, -43, 0.75, 28 - h * 5, ink);
  const top = -17 - h * 5 + 5 * cycle(t * 1.5);
  p(12, -17 - h * 5, 1, 6, ink);
  box(p, 5, top, 16, 6, gold);
  for (let i = 0; i < 4; i++) p(7 + i * 3, top + 2, 1.5, 2, shade);
}

function surveillance(p: Paint, t: number): void {
  stand(p);
  const turn = Math.sin(1.6 * Math.min(3, 5 * cycle(t / 5))) * 7;
  box(p, -16, -35, 32, 16, shade);
  for (let i = 0; i < 9; i++) p(-13, -32 + 1.35 * i, 26, 0.5, "#8d7292");
  box(p, turn - 6, -34, 13, 14, teal);
  disk(p, turn, -27, 5.75, 5.75, ink);
  disk(p, turn, -27, 4.8, 4.8, "#858bba", 0.75);
  disk(p, turn, -27, 3.3, 3.3, "#713c7e");
  disk(p, turn, -27, 2.5, 2.5, pink);
  disk(p, turn, -27, 1.4, 1.4, ink);
  p(turn - 2, -30, 1.5, 1, cream);
  p(turn - 1, -29, 1, 1, aqua);
  for (let i = 0; i < 7; i++) {
    const x = -15 + i * 5;
    disk(p, x, -36, 4, 2 + (i % 3), "#b1c9e9");
    disk(p, x, -37, 4, 1.9 + (i % 3), "#f9f7ef");
    const length = 3 + (i % 4) * 6 * cycle(t / 5);
    p(x, -35, 1.6, length * 0.7, "#a3e5fa");
    p(x + 0.5, -35, 0.6, length, cream);
    p(x, -45 + 40 * cycle(t * 0.45 + i * 0.37), 1, 1, cream);
  }
}

function football(p: Paint, t: number): void {
  const a = cycle(t / 1.3);
  const player = offset(p, -6, 0);
  const kick = Math.pow(2 * a - 1, 4);
  arm(player, 3, -21, 8, -16 - 4 * kick, gold);
  person(player, gold, -0.8 * Math.sin(a * Math.PI), 6 * kick);
  arm(player, -4, -21, -11, -16 - 4 * kick, gold);
  player(-4.5, -13, 9, 2.5, "#23639b");
  for (const side of [-1, 1]) {
    const x = side * 2.3;
    player(x - 2, -12, 4, 2.5, "#23639b");
    player(x - 2, -10, 4, 0.5, aqua);
  }
  lettering(player, "10", -20.5, 0.9, ink);
  const ball = offset(p, 5 + 3 * Math.sin(a * Math.PI), -14 - 100 * a * (1 - a));
  disk(ball, 0, 0, 5.75, 5.75, ink);
  disk(ball, 0, 0, 5, 5, "#baafc4");
  disk(ball, -0.5, -0.5, 4.5, 4.5, cream);
  for (let i = 0; i < 5; i++) {
    const angle = t * 4 + (i * 2 * Math.PI) / 5;
    const x = Math.cos(angle) * 4,
      y = Math.sin(angle) * 4;
    line(ball, 0, 0, x, y, 0.5, "#998794");
    disk(ball, x, y, 1.25, 1.25, ink);
  }
  disk(ball, 0, 0, 1.7, 1.7, ink);
  ball(-3, -3, 2, 0.6, "#ffffff");
}

function cleaner(p: Paint, t: number): void {
  const x = Math.sin(t * 2) * 6;
  const robot = offset(p, x - 6, 0);
  wheel(robot, -6, -5, 5);
  wheel(robot, 6, -5, 5);
  box(robot, -10, -19, 21, 14, teal);
  box(robot, -9, -30, 19, 14, cream);
  for (let i = 0; i < 4; i++) robot(-7, -14 + i * 1.5, 7, 0.8, ink);
  robot(2, -14, 5, 2, ink);
  robot(3, -13.5, 3, 1, pink);
  robot(-7, -27, 14, 7, ink);
  glass(robot, -7, -27, 14, 7);
  robot(-2, -19, 4, 0.6, rust);
  for (const u of [-2, 4]) robot(u, -25, 2, 3, aqua);
  robot(-1, -34, 2, 5, ink);
  disk(robot, 0, -34, 2, 2, pink);
  robot(-1, -35, 1, 1, cream);
  line(robot, 6, -14, 14, -4, 3, shade);
  line(robot, 6, -14, 14, -4, 1, "#bcabb9");
  disk(robot, 6, -14, 2.5, 2.5, ink);
  disk(robot, 6, -14, 1.5, 1.5, gold);
  robot(9, -6, 10, 2, ink);
  for (let i = 0; i < 8; i++)
    robot(9 + i * 1.25, -5, 1, 4 + Math.sin(i + t * 12), i % 2 ? gold : cream);
  const leaf = offset(p, x + 15, -9 + 4 * Math.cos(t * 5));
  line(leaf, -2, 1, 2, -1, 4, "#56b460");
  line(leaf, -3, 1, 3, -2, 2, "#c5ee66");
  line(leaf, -4, 2, 3, -2, 1, teal);
}

function startup(p: Paint, t: number): void {
  burnBarrel(p, t);
  const a = cycle(t / 4);
  if (a > 0.6) return;
  const paper = offset(p, Math.sin(t * 6) * 7, -38 - a * 48);
  box(paper, -11, -7, 22, 14, cream);
  lettering(paper, "AI", -5, 0.9, ink);
  for (let i = 0; i < 5; i++) paper(-8 + i * 3, 4 - i, 2, i + 1, teal);
  line(paper, -8, 2, 5, -2, 0.55, rust);
  for (let i = 0; i < 3; i++) paper(-9, -5 + i, 3, 0.5, "#c49073");
  paper(6, -6, 4, 2, "#c7a3a7");
  paper(8, -4, 2, 1, "#9c7f98");
  disk(paper, 7, 3, 2.25, 2.25, gold);
  paper(6, 2, 1, 1, cream);
}

function pyramid(p: Paint, x: number, y: number, h: number): void {
  for (let i = 1; i <= h; i++) {
    p(x - i, y - h + i, 2 * i, 1, ink);
    p(x - i + 0.5, y - h + i, i, 1, i % 3 ? gold : "#ec914b");
    p(x + 0.5, y - h + i, i - 0.5, 1, i % 3 ? rust : "#7c3d54");
    p(x - i + 0.5, y - h + i, 1, 0.5, cream);
    for (let j = 2; j < i - 1; j += 3) p(x - i + j, y - h + i, 0.5, 0.75, "#92574785");
  }
}
function souvenirs(p: Paint, t: number): void {
  const vendor = offset(p, -9, 0);
  person(vendor, teal);
  disk(vendor, 0, -33, 5, 2.75, cream);
  vendor(-5, -33, 10, 1, rust);
  vendor(-5, -32, 1.5, 8, cream);
  arm(vendor, -4, -21, -7, -16, teal);
  box(p, -21, -16, 42, 6, gold);
  for (const x of [-18, 15]) box(p, x, -11, 3, 11, rust);
  for (let i = 0; i < 10; i++) {
    p(-19 + 4 * i, -14, 3, 4, i % 2 ? rust : teal);
    p(-18 + 4 * i, -13, 1, 2, cream);
  }
  const lift = Math.min(1, Math.max(0, 0.5 + Math.sin(t * 2)));
  pyramid(p, 7, -17, 6);
  pyramid(p, 7, -17 - 8 * lift, 8);
  pyramid(p, 7, -17 - 18 * lift, 11);
  arm(vendor, 4, -20, 6, -20 - 12 * lift, teal);
}

export const localScenes: Record<City, RoadProp> = {
  Miami: prop(crypto, 46, 32, 1.95),
  Tokyo: prop(overtime, 46, 44, 2.2),
  Istanbul: prop(tea, 38, 46, 1.48),
  "New York": prop(pizza, 24, 46, 1.05),
  "Los Angeles": prop(influencer, 43, 46, 2.08),
  Amsterdam: prop(canal, 42, 48, 1.7),
  Athens: prop(column, 48, 30, 2.6),
  Bangkok: prop(scooter, 48, 48, 2.05),
  Paris: prop(protest, 46, 48, 2.2),
  London: prop(luxury, 44, 56, 2.6),
  "Hong Kong": prop(studio, 43, 36, 2.5),
  Shanghai: prop(crane, 48, 48, 3),
  Moscow: prop(surveillance, 46, 40, 2.8),
  Sydney: prop(magpie, 50, 46, 2.4),
  "Rio de Janeiro": prop(football, 46, 40, 2.25),
  Singapore: prop(cleaner, 36, 50, 1.45),
  "San Francisco": prop(startup, 74, 42, 2.15),
  Cairo: prop(souvenirs, 46, 44, 2.25),
  "Ciudad de México": prop(libre, 44, 36, 2.17),
};

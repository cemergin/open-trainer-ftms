// Each cell is one pixel in the helmet, jersey, shorts or bicycle.
const chase = [
  "      kkkkk      ",
  "     kwwwwbk     ",
  "    kwjwkjjbk    ",
  "    kbbjkjbbk    ",
  "    kkkbkbkkk    ",
  "     kstttsk     ",
  "    kkkttkkk     ",
  "  kkjwwwwjjjkk   ",
  " kjwjjjjjjjjjbk  ",
  " kjjjjkkkkjjjbk  ",
  " kbbjjkwwkjjbbk  ",
  " kssjjkwwkjjssk  ",
  "ktssjjkkkkjjstkk ",
  "ktkkbjjjjjjbkktk ",
  "kk kbbbbbbbbk kk ",
  "   kjjjjjjjjk    ",
  "   kddddddddk    ",
  "   kdggdddddk    ",
  "   kdddkkdddk    ",
  "    kkkrrkkk     ",
  "       ww        ",
];
const overhead = [
  "       kk        ",
  "       gg        ",
  "       gg        ",
  " kkkk  gg  kkkk  ",
  " kwskkkggkkkswk  ",
  " kstk  gg  ktsk  ",
  " kstk kkkk ktsk  ",
  "  ktkkwjjwkktk   ",
  "  kjkwjkkjwk jk  ",
  "  kjkwjkkjwkjk   ",
  "   kjkwwwwkjk    ",
  "   kjjkkkkjjk    ",
  "    kjjjjjjk     ",
  "    kbjwwjbk     ",
  "    kbjwwjbk     ",
  "    kjjjjjjk     ",
  "    kbbbbbbk     ",
  "     kddddk      ",
  "     kkkkkk      ",
  "       rr        ",
  "       gg        ",
  "       gg        ",
  "       kk        ",
];

type Paint = (x: number, y: number, w: number, h: number, color: string) => void;

export function cyclist(
  rect: Paint,
  x: number,
  y: number,
  size: number,
  jersey: string,
  phase: number,
  top: boolean,
): void {
  const ink = "#130f32";
  const colors: Record<string, string> = {
    k: ink,
    w: "#fff7da",
    j: jersey,
    b: "#55609e",
    d: "#25204b",
    s: "#ffbb80",
    t: "#b85d61",
    g: "#76709d",
    r: "#ff4267",
  };
  const pixel: Paint = (a, b, w, h, c) =>
    rect(x + (a - 8) * size, y + (b - (top ? 23 : 30)) * size, w * size, h * size, c);
  pixel(1, top ? 3 : 27, 16, 3, "#35264d");
  if (!top) {
    pixel(6, 20, 5, 10, ink);
    pixel(7, 21, 2, 8, "#706493");
    pixel(8, 22 + Math.round(phase * 2), 1, 3, "#bbaccf");
  }
  for (const side of [-1, 1]) {
    const leg = side === 1 ? 11 : 3;
    const lift = Math.round(2 * phase * side * (top ? 2 : 3)) / 2;
    const foot = (top ? 13 : 24) + lift;
    pixel(leg, top ? 13 : 18, 3, top ? 4 : foot - 16, ink);
    pixel(leg + 1, top ? 14 : 19, 1, top ? 2 : foot - 19, "#ffad77");
    pixel(leg - 1, foot, 5, 3, ink);
    pixel(leg, foot, 3, 2, "#fff6cd");
    pixel(leg, foot + 1.5, 3, 0.5, "#da6386");
    if (!top) pixel(leg + 1, foot - 1, 1, 1, "#f4e9d5");
  }
  const sprite = top ? overhead : chase;
  sprite.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) {
      const color = colors[row.charAt(j)];
      if (color) pixel(j, i, 1, 1, color);
    }
  });
  if (top || size < 1.2) return;
  // Helmet vents, reflective piping and a two-tone race bib.
  for (const side of [-1, 1]) {
    pixel(8 + side * 1.5, 1.5, 0.5, 2, ink);
    pixel(8 + side * 4, 8.5, 1, 0.5, "#fff7da");
    pixel(8 + side * 4, 14, 0.5, 3, jersey);
  }
  pixel(5, 10, 6, 4, ink);
  pixel(5.5, 10.5, 5, 3, "#fff7da");
  pixel(6, 11, 1, 2, "#483b79");
  pixel(7.5, 11, 2.5, 0.5, ink);
  pixel(9, 11.5, 0.5, 1.5, ink);
  pixel(6.5, 19, 3, 0.5, "#ffbe92");
}

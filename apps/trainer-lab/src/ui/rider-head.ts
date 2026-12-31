import type { Paint } from "./road";
import { material, type RiderLight } from "./rider-material";

const ink = "#14142e";
const shell = [
  "        ##########",
  "     ###+++***++++###",
  "   ##++********+++++=##",
  "  #++**+++=====+++====+#",
  " #+*++=====++++=====----#",
  " #++===++++======--====-#",
  "#+===+++====----====---##",
  "#==++====----====--####",
  "#=====----====--###",
  "#==---====---###",
  "##----===--##",
  "  ###---###",
  "     ###",
];

// Rear three-quarter road helmet. The narrow neck widens into the
// trapezius below the retention dial. Only the near ear and temple show.
export function helmet(p: Paint, light: RiderLight, color: string, skin: string): void {
  const flesh = material(skin, light.cool);
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x = 7.89 - 1.55 * t;
    const w = 2.52 - 0.43 * Math.sin(Math.PI * t) + 0.47 * t ** 4;
    const y = 5.32 + i * 0.375;
    p(x - w - 0.33, y, w * 2 + 0.66, 0.41, ink);
    p(x - w, y, w * 2, 0.41, i < 7 ? flesh.shadow : flesh.half);
    p(x - w + 0.23, y, w * 1.07, 0.41, i < 8 ? flesh.half : skin);
    p(x - w + 0.28, y, 0.34, 0.41, i < 7 ? flesh.half : flesh.light);
  }
  // Cropped hair, shaded nape and Y-strap behind the ear.
  for (let i = 0; i < 8; i++) {
    const end = 7.3 - 0.078 * i + 0.2 * Math.sin(i * 3.7);
    p(5.13 + i * 0.55, 4.31, 0.58, end - 4.31, ink);
  }
  for (let i = 0; i < 11; i++) {
    p(8.04 + i * 0.18, 5.57 + i * 0.276, 0.53, 0.34, ink);
    p(10.44 - i * 0.054, 5.61 + i * 0.248, 0.42, 0.33, ink);
  }
  // Jaw turns just beyond the near ear, beneath the lens.
  for (let j = 0; j < 9; j++) {
    const width = 1.83 - 0.14 * j;
    p(10, 5.1 + j * 0.34, width, 0.39, ink);
    p(10.05, 5.11 + j * 0.34, width - 0.37, 0.36, j < 4 ? flesh.shadow : flesh.half);
  }
  p(9.3, 5.52, 1.51, 1.68, ink);
  p(9.6, 5.67, 0.98, 1.74, skin);
  p(9.48, 5.82, 0.74, 0.37, flesh.light);
  p(9.83, 6.16, 0.49, 0.77, flesh.shadow);
  p(10.18, 4.42, 1.61, 1.29, ink);
  p(10.45, 4.73, 1.48, 0.67, "#5acbdd");
  p(11.16, 4.76, 0.43, 0.22, "#ffffff");
  // Curved collar rolls over the base of the neck.
  for (let i = 0; i < 19; i++) {
    const t = i / 18,
      y = 10.35 + Math.sin(Math.PI * t) * 0.68;
    p(3.24 + i * 0.33, y, 0.4, 0.86, ink);
    p(3.24 + i * 0.33, y + 0.61, 0.4, 0.41, "#eee8da");
  }
  dome((x, y, w, h, c) => p(1.055 * x - 0.43, y * 1.13, w * 1.055, h * 1.13, c), light, color);
}

function dome(p: Paint, light: RiderLight, color: string): void {
  const tone = material(color, light.cool);
  const pigments: Record<string, string> = {
    "#": ink,
    "*": tone.glint,
    "+": tone.light,
    "=": color,
    "-": tone.half,
  };
  // Cluster the pixel runs along the curved shell, with recessed channels
  // bending towards the foreshortened nose on the right.
  for (const [j, line] of shell.entries()) {
    for (let i = 0; i < line.length;) {
      const start = i,
        symbol = line.charAt(i++);
      while (line.charAt(i) === symbol) i++;
      const c = pigments[symbol];
      if (c) p(2.05 + start * 0.401, 0.52 + j * 0.48, (i - start) * 0.401, 0.5, c);
    }
  }
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 13; i++) {
      const t = i / 12;
      const x = 2.98 + j * 2.49 + t * (1.88 + 0.19 * j);
      const y = 4.09 - j * 0.27 - 2.24 * t + 0.73 * t * t;
      const width = (0.45 + 0.78 * Math.sin(Math.PI * t)) * (1 - 0.12 * j);
      p(x, y + 0.67, width, 0.32, tone.glint);
      p(x, y, width, 0.72, i < 10 ? ink : tone.shadow);
    }
  }
  p(3.66, 5.22, 2.18, 0.55, ink);
  p(3.96, 5.37, 1.34, 0.25, "#ff545d");
  p(5.34, 6.26, 1.62, 0.8, ink);
  p(5.73, 6.42, 0.76, 0.29, "#737996");
}

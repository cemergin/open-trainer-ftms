import type { Paint } from "./road";
import { material, type RiderLight } from "./rider-material";

const ink = "#10102a";

// Rear view with a sliver of the right temple. The vents follow the
// crown down to the exhausts, either side of the central spine.
const shell = [
  "           ############",
  "        ###+++++****+++###",
  "      ##++****+++++++***++##",
  "     #++**+++======++++**+++#",
  "    #+**++==-==+++=--=+++*+++#",
  "   #+*++==-#-=+++=-#-=+++-=++#",
  "  #+*++=-##-=+++=-##-=++-#-=++#",
  "  #+++=-##-=+++=-###-=+-##-==+#",
  " #+++=-##-=+++=-###-=+-###-=+=#",
  " #++=-##-=+++=-###-=++-##-=+=-#",
  " #+=-##-=+++=-###-=++=-#-=+==-#",
  "#+=-##-=++==-###-=++==--=+==--#",
  "#+=-#-=++==-###-=++=====+=---##",
  "#+=--=++==--##-=++==--===-####",
  "#====++==---#-=++=--=--#####",
  "#-==++==--====++==--#######",
  "##-====---=======-####--##",
  " #-======-----#####----##",
  " ##-------#######----###",
  "  ###-####--=======##",
  "    ##--========###",
  "      ##########",
];
function shellRows(): { x: number; y: number; width: number; symbol: string }[] {
  const runs = [];
  for (const [y, line] of shell.entries()) {
    for (let i = 0; i < line.length;) {
      const x = i,
        symbol = line.charAt(i++);
      while (line.charAt(i) === symbol) i++;
      if (symbol !== " ") runs.push({ x, y, width: i - x, symbol });
    }
  }
  return runs;
}
const runs = shellRows();

export function helmet(p: Paint, light: RiderLight, color: string, skin: string): void {
  const flesh = material(skin, light.cool);
  // The base of the skull sits down inside the shoulder line. Wrap a
  // short band of exposed nape around the axis of the jersey collar.
  for (let row = 0; row < 10; row++) {
    const t = row / 9,
      y = 8.11 + t * 3.31;
    const x = 0.42 - 0.42 * t;
    const r = 2.61 - 0.48 * Math.sin(Math.PI * t) + 0.31 * t * t;
    p(x - r - 0.36, y, r * 2 + 0.72, 0.4, ink);
    p(x - r, y, r * 2, 0.4, t < 0.55 ? flesh.shadow : flesh.half);
    p(x - r + 0.29, y, r * 1.24, 0.4, t < 0.62 ? flesh.half : skin);
    p(x + 0.57 * r, y, 0.39, 0.4, flesh.shadow);
  }
  for (let i = 0; i < 21; i++) {
    const t = i / 20,
      y = 10.82 + 0.76 * Math.sin(Math.PI * t);
    p(-3.08 + 0.29 * i, y, 0.34, 0.77, ink);
    p(-3.08 + 0.29 * i, y + 0.54, 0.34, 0.33, "#fff4d8");
  }
  // Slightly exaggerate the head for race-size readability. Scale the
  // skull, ears and helmet together about the nape, leaving the collar fixed.
  const size = 1.14;
  const nape = 10.15;
  const lift = 0.95;
  const head: Paint = (x, y, w, h, c) =>
    p(x * size, nape - lift + (y - nape) * size, w * size, h * size, c);
  shellAndStraps(head, light, color, skin);
}

function shellAndStraps(p: Paint, light: RiderLight, color: string, skin: string): void {
  const flesh = material(skin, light.cool);
  // A glimpse of the near cheek and glasses follows the bike's yaw.
  // The back of the helmet hides most of the far ear.
  p(-3.42, 8.24, 0.99, 1.49, ink);
  p(-3.18, 8.56, 0.52, 0.9, flesh.half);
  for (let row = 0; row < 9; row++) {
    const t = row / 8;
    const w = 1.94 - 0.87 * t * t;
    const y = 7.32 + row * 0.32;
    p(2.52, y, w, 0.36, ink);
    p(2.72, y, w - 0.48, 0.35, t < 0.45 ? flesh.shadow : flesh.half);
  }
  p(3.48, 7.08, 1.43, 1.15, ink);
  p(3.86, 7.42, 1.03, 0.47, "#80e6f7");
  p(4.44, 7.42, 0.37, 0.26, "#fff9de");
  p(2.61, 7.64, 1.21, 1.89, ink);
  p(2.82, 7.88, 0.84, 1.32, skin);
  p(2.88, 8.03, 0.61, 0.34, flesh.light);
  p(3.06, 8.37, 0.36, 0.58, flesh.shadow);
  for (let i = 0; i < 9; i++) {
    p(1.81 + 0.17 * i, 8.01 + 0.236 * i, 0.39, 0.31, ink);
    p(3.9 - 0.07 * i, 8.23 + 0.203 * i, 0.32, 0.28, ink);
  }
  // Cropped hair, lower shell cradle and rear fit dial.
  p(-2.78, 8.43, 5.87, 1.1, ink);
  // Taper the cropped hair into a shallow arc above the exposed nape.
  for (let i = -7; i <= 7; i++) {
    const u = i / 7;
    const h = 1.04 - 0.55 * u * u + 0.07 * (i % 2);
    const x = i * 0.35;
    p(x, 9.3, 0.37, h, ink);
    p(x, 9.35, 0.37, h * 0.72, i % 3 === 0 ? "#473344" : "#312336");
    p(x, 9.3 + h, 0.37, 0.2, flesh.shadow);
  }
  const tones = material(color, light.cool);
  const colors: Record<string, string> = {
    "#": ink,
    "*": tones.glint,
    "+": tones.light,
    "=": color,
    "-": tones.half,
  };
  for (const { x, y, width, symbol } of runs) {
    const c = colors[symbol];
    if (c) p(-4.25 + x * 0.306, 2.65 + y * 0.317, width * 0.306, 0.34, c);
  }
  p(-2.22, 8.16, 2.12, 0.46, ink);
  p(-1.94, 8.23, 1.51, 0.24, "#ff5965");
  p(-1.86, 9.23, 2.6, 0.61, ink);
  p(-1.47, 9.49, 1.63, 0.47, "#606181");
  p(-1.06, 9.49, 0.81, 0.25, "#adb5d2");
}

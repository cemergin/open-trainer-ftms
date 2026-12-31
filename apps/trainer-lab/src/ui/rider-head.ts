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
      y = 8.34 + t * 3.08;
    const x = 0.42 - 0.42 * t;
    const r = 2.61 - 0.48 * Math.sin(Math.PI * t) + 0.31 * t * t;
    p(x - r - 0.36, y, r * 2 + 0.72, 0.4, ink);
    p(x - r, y, r * 2, 0.4, t < 0.55 ? flesh.shadow : flesh.half);
    p(x - r + 0.29, y, r * 1.24, 0.4, t < 0.62 ? flesh.half : skin);
    p(x + 0.57 * r, y, 0.39, 0.4, flesh.shadow);
  }
  for (const side of [-1, 1]) {
    const x = side === 1 ? 3.18 : -3.17;
    p(x - 0.54, 7.34, 1.17, 2.44, ink);
    p(x - 0.37, 7.63, 0.81, 1.78, flesh.half);
    p(x - 0.25, 8.13, 0.56, 0.93, skin);
    p(x - 0.12, 8.23, 0.34, 0.54, flesh.shadow);
    for (let i = 0; i < 7; i++) p(x - side * i * 0.12 - 0.26, 8.77 + i * 0.26, 0.44, 0.32, ink);
  }
  p(3.59, 7.38, 1.27, 1.03, ink);
  p(3.86, 7.57, 0.87, 0.42, "#80e6f7");
  // Cropped hair, lower shell cradle and rear fit dial.
  p(-2.78, 8.52, 5.87, 1.23, ink);
  p(-2.2, 9.46, 4.41, 0.55, ink);
  p(-1.43, 9.78, 2.46, 0.42, "#272039");
  for (let i = 0; i < 21; i++) {
    const t = i / 20,
      y = 10.82 + 0.76 * Math.sin(Math.PI * t);
    p(-3.08 + 0.29 * i, y, 0.34, 0.77, ink);
    p(-3.08 + 0.29 * i, y + 0.54, 0.34, 0.33, "#fff4d8");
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
  p(-1.31, 9.23, 2.6, 0.61, ink);
  p(-0.92, 9.49, 1.63, 0.47, "#606181");
  p(-0.51, 9.49, 0.81, 0.25, "#adb5d2");
}

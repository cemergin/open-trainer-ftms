import type { Paint } from "./road";

// A tapered, ringed trunk and layered fronds. Each leaflet hangs below
// its spine, with the most wind movement at the outer tips.
export function palm(p: Paint, t: number): void {
  const ink = "#161535";
  const bend = 0.84 * Math.sin(t * 1.2);
  for (let i = 0; i < 48; i++) {
    const r = 1.42 - i * 0.014;
    const x = -1.9 * Math.sin((i * Math.PI) / 48) + bend * (i / 47) ** 2;
    p(x - r, -i - 1, r * 2, 1, ink);
    p(x - r + 0.25, -i - 1, 0.45, 0.92, i % 3 ? "#af5468" : "#ffab79");
    if (i % 3 === 0) p(x - 0.38, -i - 1, r, 0.47, "#76345c");
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const length = [12, 17.5, 16, 9][j] ?? 12;
      const rise = [0, 5, 10, 14][j] ?? 0;
      const wind = Math.sin(t * 1.7 + side + j) * 1.45;
      for (let i = 0; i < 16; i++) {
        const u = i / 15;
        const x = bend * (1 - u * u) + side * (u * length + wind * u * u);
        const y = -47 - 2 * rise * u + (rise + 8 - j * 4 + wind) * u * u;
        const blade =
          (1 - u) * 3.35 +
          1.1 +
          u * 0.48 * Math.sin(t * 3.44 - i * 0.56 + side + j) +
          (i % 3 === 1 ? 1.62 : 0);
        p(x - 0.72, y, 1.6, blade, ink);
        p(x - 0.67, y, 1.42, blade * 0.54, j < 2 ? "#12526a" : "#127878");
        if (i % 2 === 0) p(x + side * 0.46, y + blade * 0.7, 0.76, blade * 0.58, "#132342");
        if (i < 13) p(x - 0.72, y - 0.23, 1.52, 0.45, j < 2 ? "#1e948f" : "#74dfbb");
      }
    }
  }
  p(-2, -1.35, 4, 1.35, ink);
  p(bend - 1.45, -47, 2.8, 1.8, ink);
  p(bend + 0.28, -46.72, 1.12, 0.84, "#ffb969");
}

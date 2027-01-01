import { reformaLights } from "./cdmx-skyline";
import { towerLights } from "./tokyo-tower";
import type { City } from "./circuit-map";
import type { Paint } from "./road";

const stars = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 171.2 + 54) % 478,
  y: 2 + ((i * i * 1.93) % 23),
  rate: 0.75 + (i % 7) * 0.18,
}));

function flare(p: Paint, x: number, y: number, r: number, color: string): void {
  p(x - r, y - 0.28, r * 2, 0.56, color);
  p(x - 0.28, y - r, 0.56, r * 2, color);
  p(x - 0.55, y - 0.55, 1.1, 1.1, "#fffce1");
}

// Slow and out of phase, so there is no simultaneous flash across the sky.
export function glimmer(p: Paint, t: number, city: City): void {
  for (const { x, y, rate } of stars) {
    const pulse = (0.5 + 0.5 * Math.cos(t * rate + x)) ** 6;
    if (pulse > 0.25) flare(p, x, y, pulse * 2.4, "#ffeccfa6");
    else p(x, y, 0.72, 0.72, "#fff6d463");
  }
  if (city === "Tokyo") towerLights(p, t);
  const pass = (t + city.length * 0.67) % 28;
  if (pass < 2.6) {
    const x = 399 - pass * 58,
      y = pass * 11 - 3;
    for (let i = 0; i < 15; i++)
      p(x + i * 1.5, y - i * 0.28, 1.6, 0.65, i < 5 ? "#ffeac8ba" : "#ffb2cd64");
    flare(p, x, y, 1.65, "#fff2dc");
  }
  if (city === "Ciudad de México") {
    reformaLights(p, t);
    return;
  }
  // Broken vertical reflections below the skyline, plus the sunset path.
  for (let i = 0; i < 19; i++) {
    const x = i === 0 && city === "Miami" ? 299 : (i * 137 + 16) % 476;
    const phase = 0.8 * t + i * 3;
    const color = i % 2 ? "#7ffffe70" : "#ffcc987d";
    for (let j = 0; j < 5; j++) {
      const wave = phase + j * 2.73;
      const u = x + Math.sin(wave) * 4,
        v = 83 + j * 2.7 + Math.sin(wave * 1.6);
      const width = 4 + Math.cos(wave) * 3.6;
      p(u - width, v, width * 2, 0.7, color);
      const light = Math.sin(wave * 1.35);
      if (light > 0.965) flare(p, u, v, 1 + (light - 0.965) * 48, "#fff6c8bd");
    }
  }
}

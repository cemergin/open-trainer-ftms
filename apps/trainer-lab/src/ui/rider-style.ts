import type { RiderPose } from "../rider-poses";
import type { RiderKit } from "../rider-kit";
import { material } from "./rider-material";
import type { Paint } from "./road";

type Style = RiderPose["profile"];
const ink = "#100e29";
const paper = "#fffbe6";

function inks(style: Style, kit: RiderKit, cool: boolean): Map<string, string> {
  const colors = new Map<string, string>();
  for (const base of [kit.skin, kit.shorts, kit.jersey, kit.helmet, paper]) {
    const tones = material(base, cool);
    if (style === "Neon") {
      colors.set(tones.glint, "#d1ffff");
      colors.set(tones.light, "#3deffc");
      colors.set(tones.half, "#5439ac");
      colors.set(tones.shadow, "#201442");
      colors.set(tones.bounce, "#ff51c8");
    } else if (style === "Manga") {
      // Keep the selected kit colours as spot inks on black and ivory.

      colors.set(tones.light, paper);
      colors.set(tones.glint, "#ffffff");
      colors.set(tones.half, "#918698");
      colors.set(tones.shadow, base === kit.jersey ? "#918698" : ink);
      colors.set(tones.bounce, paper);
    } else {
      // Flat cel colours with a single stepped shadow.
      colors.set(tones.light, base);
      colors.set(tones.glint, paper);
      colors.set(tones.half, tones.shadow);
      colors.set(tones.bounce, base);
    }
  }
  return colors;
}

export function styleRider(p: Paint, style: Style, kit: RiderKit, cool: boolean): Paint {
  if (style === "Anime") return p;
  const colors = inks(style, kit, cool);
  if (style === "Arcade") {
    // Snap both ends of a run to the same coarse sprite lattice.
    const snap = (v: number): number => Math.round(v * 2) / 2;
    return (x, y, w, h, c) => {
      const u = snap(x),
        v = snap(y);
      const width = snap(x + w) - u,
        height = snap(y + h) - v;
      const edge = c === ink || c === "#10102a" ? 0.14 : 0;
      p(u - edge, v, Math.max(0.5, width) + edge * 2, Math.max(0.5, height), colors.get(c) ?? c);
    };
  }
  if (style === "Cartoon") {
    return (x, y, w, h, c) => {
      const outline = c === ink || c === "#10102a" ? 0.19 : 0;
      p(x - outline, y, w + outline * 2, h, colors.get(c) ?? c);
    };
  }
  if (style === "Manga") {
    return (x, y, w, h, c) => {
      const tone = colors.get(c) ?? c;
      p(x, y, w, h, tone);
      if (tone === "#918698") {
        const offset = Math.round(y * 3) % 2 ? 0.39 : 0;
        for (let i = offset; i + 0.28 < w; i += 0.78) p(x + i, y, 0.28, Math.min(h, 0.29), ink);
      }
    };
  }
  return (x, y, w, h, c) => p(x, y, w, h, colors.get(c) ?? c);
}

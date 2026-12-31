// Five tones for a curved surface. Keep the centre swatch intact and
// bounce cool pavement light into the edge furthest from the key light.
export interface RiderLight {
  side: -1 | 1;
  cool: boolean;
}
export const studioLight: RiderLight = { side: -1, cool: false };

function blend(base: number, target: number, amount: number): string {
  const channel = (shift: number): number => {
    const a = (base >> shift) & 255,
      b = (target >> shift) & 255;
    return Math.round(a + (b - a) * amount);
  };
  const result = (channel(16) << 16) | (channel(8) << 8) | channel(0);
  return "#" + result.toString(16).padStart(6, "0");
}

const palettes = new Map<string, ReturnType<typeof palette>>();
function palette(
  color: string,
  cool: boolean,
): { light: string; glint: string; half: string; shadow: string; bounce: string } {
  const base = Number.parseInt(color.slice(1), 16);
  const sun = cool ? 0x9aefff : 0xffe6ac;
  return {
    light: blend(base, sun, 0.28),
    glint: blend(base, cool ? 0xdfffff : 0xfff6d7, 0.62),
    half: blend(base, 0x30254e, 0.24),
    shadow: blend(base, 0x190e33, 0.57),
    bounce: blend(base, 0x8d8bdf, 0.42),
  };
}

export function material(color: string, cool: boolean): ReturnType<typeof palette> {
  const key = cool ? color + "cool" : color;
  const existing = palettes.get(key);
  if (existing) return existing;
  const next = palette(color, cool);
  palettes.set(key, next);
  return next;
}

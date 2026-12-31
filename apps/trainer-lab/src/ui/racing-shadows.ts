import { unitsPerMetre } from "./scene-scale";
import type { Paint, View } from "./road";
import { slice } from "./track-geometry";

// Project the bent torso, elbows and both wheel contact points onto the
// road. A short cobalt shadow at night, longer at a low coastal sunset.
export function racingShadow(
  p: Paint,
  view: View,
  ahead: number,
  lane: number,
  phase: number,
): void {
  const night = view.track.surface === "night";
  const reach = night ? 0.83 : 1.55;
  const direction = view.track.surface === "desert" ? 1 : -1;
  const shoulder = 0.62 + phase * 0.013;
  const step = 0.075;
  const lateral = (lane * 119) / unitsPerMetre;
  const start = ahead - reach;
  let bottom = slice(view, start);
  for (let i = 1; i <= 36; i++) {
    const distance = i * step;
    const far = slice(view, start + distance);
    if (far.ground < 216 && bottom.ground > far.ground) {
      const t = distance / reach;
      const extension = Math.max(0, 1 - t);
      const head = Math.max(0, 1 - Math.abs(t - 0.11) * 9);
      const chest = Math.max(0, 1 - Math.abs(t - 0.39) * 3.2);
      const legs = Math.max(0, 1 - Math.abs(t - 0.76) * 2.5);
      const radius = (0.035 + head * 0.096 + chest * 0.25 + legs * 0.13) * far.scale;
      const x =
        far.center + lateral * far.scale + far.scale * direction * extension * shoulder * reach;
      p(
        x - radius,
        far.ground,
        radius * 2,
        bottom.ground - far.ground,
        night ? "#0d0b2f80" : "#190e345e",
      );
    }
    bottom = far;
    if (distance >= reach + 0.96) break;
  }
}

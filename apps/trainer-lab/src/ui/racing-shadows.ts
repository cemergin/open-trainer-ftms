import { unitsPerMetre } from "./scene-scale";
import type { Paint, View } from "./road";
import { slice } from "./track-geometry";

// Project the bent torso, elbows and rear contact patch onto the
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
  const [riderX] = view.project(ahead, lane);
  const direction = Math.max(-1, Math.min(1, (riderX - view.lightX) / 64));
  const shoulder = 0.62 + phase * 0.013;
  const step = 0.075;
  const lateral = (lane * 119) / unitsPerMetre;
  const start = ahead - reach;
  let bottom = slice(view, start);
  for (let i = 1; i <= Math.ceil(reach / step); i++) {
    const distance = Math.min(reach, i * step);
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
  }
}

import { circuitMeters } from "../arcade";
import type { Frame } from "./circuit-art";
import { prop } from "./scene-scale";
import { arm, person } from "./street-people";
import { offset, ink, pink, aqua, gold, cream } from "./street-ink";
import { lettering } from "./roadside-details";

// Evaluate the location of each group, not the camera, so the crowd stays
// anchored to the verge. Leave gaps for the usual city scenery.
export function cheeringAt(meters: number, hard: boolean): boolean {
  if (meters < 0) return false;
  const here = meters % circuitMeters;
  return (
    (here >= 135 && here < 180) ||
    (here >= 560 && here < 610) ||
    here >= 940 ||
    (hard && here % 100 < 42)
  );
}

export function extraCrowds(frame: Frame): boolean {
  return frame.hard === true || frame.effort?.sprint === true;
}

export const fans = prop(
  (p, time, effort) => {
    const pace = effort?.sprint ? 8 : 5;
    const wave = time * pace;
    for (const [i, shirt] of [pink, aqua, gold].entries()) {
      const bounce = Math.sin(wave + i * 2);
      const fan = offset(p, (i - 1) * 13, 0);
      person(fan, shirt, bounce);
      for (const side of [-1, 1]) {
        const lift = Math.sin(wave + side + i);
        arm(fan, side * 4, -22, side * (7 + 2 * lift), -33 - 4 * lift, shirt);
      }
    }
    const sign = offset(p, 0, Math.sin(wave) * 1.4);
    sign(-12, -21, 24, 11, ink);
    sign(-11, -20, 22, 9, cream);
    // A small roadside joke for the fast lane.
    if (effort?.sprint) lettering(sign, "NO FEES", -18, 0.73, ink);
    else lettering(sign, effort?.onTarget ? "YES" : "GO", -19, 1.4, ink);
  },
  40,
  48,
  2.1,
);

import { racingLine } from "../arcade";

// Pan around a point just behind the rear tyre. This is a pure function of
// distance so a seek, a paused frame and a live frame share the same view.
export function chaseCamera(
  meters: number,
  bend: number,
  still: boolean,
): {
  lateral: number;
  skyline: number;
  quay: number;
} {
  if (still) return { lateral: 0, skyline: 0, quay: 0 };
  const lateral = 82 * racingLine(meters - 2.5);
  const turn = bend / 158;
  return {
    lateral,
    skyline: -turn * 11 - lateral * 0.04,
    quay: -turn * 17 - lateral * 0.14,
  };
}

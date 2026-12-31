import { mmPerUnit } from "./rider-geometry";
import type { Paint } from "./road";

// One metre at the rear tyre in the 480 × 216 chase view. The pavement
// is 364 units across, or about 6.2 m. Projection applies distance once.
export const unitsPerMetre = 58.5;
export const cameraDepth = 2.4;
export const riderScale = (2 * mmPerUnit * unitsPerMetre) / (1000 * cameraDepth);
export const crownHeight = 31.55 * riderScale;

export interface RoadProp {
  draw: (p: Paint, time: number) => void;
  height: number;
  width: number;
  unit: number;
}

// Source sprites vary in resolution. Give each one a world height in metres
// and leave its aspect ratio intact.
export function prop(
  draw: RoadProp["draw"],
  rows: number,
  columns: number,
  metres: number,
): RoadProp {
  const height = metres * unitsPerMetre;
  const unit = height / rows;
  return { draw, height, width: columns * unit, unit };
}

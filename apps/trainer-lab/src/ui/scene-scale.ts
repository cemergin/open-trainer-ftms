import type { StreetEffort } from "./street-satire";
import { mmPerUnit } from "./rider-geometry";
import type { Paint } from "./road";

// One metre at the rear tyre in the 480 × 216 chase view. The pavement
// is 364 units across, or about 6.2 m. Projection applies distance once.
export const unitsPerMetre = 58.5;
// Overscan leaves room for the skyline to pan on both sides of the track.
export const sceneWidth = 480;
export const skyMargin = 14;
export const skyWidth = sceneWidth + skyMargin * 2;
export const cameraDepth = 2.4;
export const riderScale = (2 * mmPerUnit * unitsPerMetre) / (1000 * cameraDepth);
export const crownHeight = 31.55 * riderScale;

// Occluding edge in sprite units, plus real depth for the side wall.
export interface SideWall {
  inset: number;
  base: number;
  top: number;
  depth: number;
  shade: string;
  trim: string;
}

export interface RoadProp {
  wall: SideWall | undefined;
  draw: (p: Paint, time: number, effort?: StreetEffort) => void;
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
  wall?: SideWall,
): RoadProp {
  const height = metres * unitsPerMetre;
  const unit = height / rows;
  return { draw, wall, height, width: columns * unit, unit };
}

import { unitsPerMetre } from "./scene-scale";
import type { Paint, View } from "./road";
import { face, panel, slice, type Slice } from "./track-geometry";

const ink = "#181630";
const slate = "#393452";
const pearl = "#fff0cc";
const lift = 1.46;

// Hold the gate until both posts and the underside have cleared the camera.
export function gateDistance(meters: number): number {
  return Math.ceil((meters - 16) / 200) * 200 + 10 - meters;
}

// A raised edge, its road-facing fascia and inlaid reflectors converge
// more strongly than the skyline. Low enough to see the scenery beyond it.
export function balustrade(p: Paint, view: View): void {
  const { trim, surface } = view.track;
  const stone = surface === "stone" || surface === "desert";
  const first = Math.floor(view.meters / 4);
  let far = slice(view, (first + 16) * 4 - view.meters);
  for (let i = first + 15; i >= first - 2; i--) {
    const ahead = i * 4 - view.meters;
    if (ahead + 4 <= -4.5) break;
    const near = slice(view, Math.max(-4.5, ahead));
    for (const side of [-1, 1]) {
      const offset = side * 3.49;
      panel(p, near, far, offset, 0, 0.08, ink);
      panel(p, near, far, offset, 0.08, 0.103, stone ? pearl : trim);
      if (i % 5 !== 0) {
        panel(p, near, far, offset, 0.337, 0.403, ink);
        panel(p, near, far, offset, 0.388, 0.412, stone ? pearl : trim);
        panel(p, near, far, offset, 0.412, 0.425, "#ffe7cacf");
      }
      if (ahead < -4.5) continue;
      const x = offset - 0.055;
      face(p, near, x, 0, 0.11, 0.49, ink);
      face(p, near, x, 0.14, 0.045, 0.34, slate);
      face(p, near, x, 0.39, 0.11, 0.065, trim);
      face(p, near, x - 0.01, 0.485, 0.13, 0.028, pearl);
    }
    far = near;
  }
}

function pillar(p: Paint, near: Slice, far: Slice, side: number, trim: string): void {
  const inner = 3.19 * side;
  const left = side === 1 ? inner : inner - 0.31;
  panel(p, near, far, inner, 0, 3.37 + lift, slate);
  panel(p, near, far, inner, 0.22, 0.49, trim);
  panel(p, near, far, inner, 2.7, 3.31 + lift, ink);
  face(p, near, left, 0, 0.31, 3.35 + lift, ink);
  face(p, near, left + 0.055, 0.08, 0.09, 3.19 + lift, slate);
  face(p, near, left - 0.055, 0, 0.42, 0.25, ink);
  face(p, near, left, 0.25, 0.31, 0.07, trim);
  face(p, near, left + 0.21, 0.36, 0.042, 2.42 + lift, trim);
  for (let i = 0; i < 3; i++) face(p, near, left + 0.05, 2.27 + i * 0.145, 0.2, 0.067, pearl);
}

// The crossbeam has a separate rear edge, a foreshortened underside and
// stepped corner braces. Its opening stays clear of riders and pickups.
export function portal(p: Paint, view: View, ahead: number): void {
  const near = slice(view, ahead);
  const far = slice(view, ahead + 1.08);
  // Raise the lintel above the city silhouette. A second projected plane
  // keeps the underside visible as the camera passes under the arch.
  for (const side of [-1, 1]) pillar(p, near, far, side, view.track.trim);
  near.ground -= lift * near.scale;
  far.ground -= lift * far.scale;
  const { trim } = view.track;
  const frontY = near.ground - 2.99 * near.scale;
  const rearY = far.ground - 2.94 * far.scale;
  p(
    near.center - 3.19 * near.scale,
    frontY,
    6.38 * near.scale,
    Math.max(0.1, rearY - frontY),
    slate,
  );
  face(p, far, -3.5, 2.94, 7, 0.33, slate);
  face(p, far, -3.45, 2.94, 6.9, 0.062, trim);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const w = 0.11 * (i + 1);
      face(p, near, side * 3.19 - (side === 1 ? w : 0), 2.49 + i * 0.09, w, 0.1, ink);
    }
    for (let i = 0; i < 4; i++) {
      const x = side * (1.08 + i * 0.54);
      face(p, far, x - 0.15, 2.97, 0.3, 0.05, pearl);
    }
  }
  face(p, near, -3.56, 2.99, 7.12, 0.37, ink);
  face(p, near, -3.56, 3.34, 7.12, 0.045, pearl);
  face(p, near, -3.42, 3.025, 6.84, 0.026, trim);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      for (let j = -2; j <= 2; j++) {
        const x = side * (2.26 + 0.28 * i + Math.abs(j) * 0.056);
        face(p, near, x - 0.056, 3.16 + j * 0.046, 0.112, 0.047, i === 0 ? pearl : trim);
      }
    }
    face(p, near, side * 1.35 - 0.61, 3.16, 1.22, 0.035, slate);
  }
  wingedSun(p, near, trim);
}

// An enamel race badge, repeated on the arches. Reserve checks for the
// actual lap line, so a decorative arch never signals the end of a lap.
function wingedSun(p: Paint, near: Slice, trim: string): void {
  face(p, near, -0.23, 2.96, 0.46, 0.43, ink);
  for (let row = -4; row <= 4; row++) {
    const w = Math.sqrt(22 - row * row) * 0.04;
    face(p, near, -w, 3.16 + row * 0.04, w * 2, row < 0 ? 0.028 : 0.04, row < 0 ? trim : pearl);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = 0.2 + i * 0.14;
      face(
        p,
        near,
        side * 0.245 - (side === 1 ? w : 0),
        3.07 + i * 0.076,
        w,
        0.045,
        i === 2 ? pearl : trim,
      );
    }
  }
}

export const beamHeight = lift + 3.16;
export const beamDepth = 1.36;

// Parallel posts leave two narrow strokes leading back to the arch.
// The slanted crosspiece and its supports meet at one projected height.
export function gateShadow(p: Paint, view: View, ahead: number): void {
  const { back, lateral } = view.sun;
  const foot = ahead - beamHeight * back;
  const [, start] = view.project(ahead + beamDepth, 0);
  const [, end] = view.project(Math.max(-4.5, foot), 0);
  for (let y = Math.floor(start * 2) / 2; y < Math.min(216, end); y += 0.5) {
    const [x, s, d] = view.row(y + 0.25);
    const scale = s * unitsPerMetre;
    const z = d - view.meters;
    if (z < foot) continue;
    const near = Math.max(0, (ahead - z) / back) * lateral;
    const far = Math.min(beamHeight, (ahead + beamDepth - z) / back) * lateral;
    const min = Math.min(near, far),
      max = Math.max(near, far);
    if (z < foot + beamDepth) {
      p(x + (min - 3.5) * scale, y, (7 + max - min) * scale, 0.5, "#110f3455");
    } else {
      for (const side of [-1, 1])
        p(x + (min + 3.35 * side - 0.15) * scale, y, (0.3 + max - min) * scale, 0.5, "#110f344d");
    }
  }
}

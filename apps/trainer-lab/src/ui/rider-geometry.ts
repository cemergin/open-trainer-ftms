// Side elevation in mm, measured forward and up from the rear contact patch.
// The same anchors drive the bicycle, the joints and the editor preview.
export type Point = readonly [number, number];
export const bike = {
  wheelbase: 995,
  radius: 338,
  crank: 172.5,
  axle: [0, 338],
  front: [995, 338],
  bottom: [410, 270],
  saddle: [200, 1004],
  seat: [258, 772],
  head: [856, 814],
  stem: [935, 900],
  hood: [1020, 847],
  hip: [211, 1074],
} as const;
// One crank just past the top of the stroke keeps the shoes separated
// in a stationary preview. The same angle starts the cadence animation.
export const startAngle = -Math.PI / 3;
export const mmPerUnit = 27.5;
export const thighLength = 468;
export const shinLength = 460;

export function legPose(
  sin: number,
  cos: number,
): { ankle: Point; knee: Point; pedal: Point; heel: Point; toe: Point } {
  const pedal: Point = [bike.bottom[0] + bike.crank * cos, bike.bottom[1] - bike.crank * sin];
  // Pitch the shoe down slightly through extension. Ball of foot stays on spindle.
  const pitch = 0.12 + 0.16 * sin - 0.08 * cos;
  const c = Math.cos(pitch),
    s = Math.sin(pitch);
  const foot = (forward: number, up: number): Point => [
    pedal[0] + forward * c + up * s,
    pedal[1] - forward * s + up * c,
  ];
  const ankle = foot(-128, 84);
  const dx = ankle[0] - bike.hip[0],
    dy = ankle[1] - bike.hip[1];
  const distance = Math.hypot(dx, dy);
  const along = (distance ** 2 + thighLength ** 2 - shinLength ** 2) / (2 * distance);
  const bend = Math.sqrt(Math.max(0, thighLength ** 2 - along ** 2));
  const knee: Point = [
    bike.hip[0] + (dx * along - dy * bend) / distance,
    bike.hip[1] + (dy * along + dx * bend) / distance,
  ];
  return { knee, pedal, ankle, heel: foot(-180, 37), toe: foot(73, 33) };
}

// Orthographic chase view. A small amount of elevation reveals the front hub.
export function projectRider([forward, height]: Point, lateral = 0): Point {
  return [
    (forward * 0.305 + lateral * 0.952) / mmPerUnit,
    62 - (height + (forward * 0.952 - lateral * 0.305) * 0.145) / mmPerUnit,
  ];
}

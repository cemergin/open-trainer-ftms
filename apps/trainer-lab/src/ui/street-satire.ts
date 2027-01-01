import { inPocket } from "../effort";
import type { City } from "./circuit-map";
import type { Paint, View } from "./road";
import { lettering } from "./roadside-details";
import { cameraDepth, type RoadProp } from "./scene-scale";
import { localScenes } from "./street-cities";
import { ads, reactions, rareSigns } from "./street-ads";
import { ink, gold, cream, pink } from "./street-ink";

export interface StreetEffort {
  pedaling: boolean;
  sprint: boolean;
  onTarget: boolean;
  beat: number;
}

export function streetEffort(rpm?: number, watts = 0, target = 0, beat = 0): StreetEffort {
  const pedaling = rpm === undefined ? watts > 0 : rpm > 0;
  return {
    pedaling,
    sprint: pedaling && ((rpm ?? 0) >= 105 || watts >= Math.max(200, target * 1.25)),
    onTarget: pedaling && inPocket(watts, target),
    beat,
  };
}

// One encounter per eight pairs. Vary the position by up to two pairs
// without rolling random numbers during rendering or changing a restored ride.
export const pairSpacing = 18;
function cameoPair(group: number): number {
  return 3 + ((group * 3 + 2) % 5);
}
export const firstCameoMeters = cameoPair(0) * pairSpacing;
export const paywallMeters = 535;
export function streetProp(city: City, index: number, side: number): RoadProp | undefined {
  if (index < 0) return;
  const group = Math.floor(index / 8);
  const pair = cameoPair(group);
  const verge = (group + Math.floor(group / 2)) % 2 === 0 ? -1 : 1;
  if (index % 8 !== pair || side !== verge) return;
  if (group % 2 === 0) return localScenes[city];
  const rank = Math.floor(group / 2);
  if (rank % 2 === 0) return ads[Math.floor(rank / 2) % ads.length];
  if (rank % 8 === 7) return rareSigns[Math.floor(rank / 8) % rareSigns.length];
  return reactions[Math.floor((rank % 8) / 2)];
}

export function drawPaywall(
  p: Paint,
  view: View,
  effort: StreetEffort | undefined,
  still: boolean,
): void {
  const ahead = paywallMeters - (view.meters % 4000);
  if (ahead > 65 || ahead < -3) return;
  const [cx, y, d] = view.project(ahead, 0);
  const s = d / cameraDepth;
  const split = Math.min(1, Math.max(0, (11 - ahead) / 10));
  const sparks = !still && effort?.pedaling;
  const paint: Paint = (x, v, w, h, c) => p(cx + x * s, y + v * s, w * s, h * s, c);
  for (const side of [-1, 1]) {
    const x = side * 169;
    paint(x - 5, -177, 10, 177, ink);
    paint(x - 3, -171, 3, 122, pink);
    paint(side > 0 ? 124 : -169, -167, 45, 6, ink);
    paint(x + 2, -175, 1, 120, "#bb9ad2");
    for (let row = 0; row < 6; row++) {
      const top = -166 + row * 18;
      paint(x - 4, top, 8, 3, "#51415f");
      paint(x - 3, top, 6, 1, cream);
    }
    paint(x - 6, -57, 12, 57, ink);
    paint(x - 4, -54, 8, 48, pink);
    paint(x - 4, -49, 8, 6, cream);
    paint(x - 8, -8, 16, 8, ink);
    paint(x - 6, -7, 12, 2, gold);
    for (let i = 0; i < 6; i++) {
      const shift = split * (6 - i) * 28;
      const u = side * (14 + i * 28 + shift) - 14;
      const v = -44 + (sparks ? ((i % 3) - 1) * 24 * Math.sin(Math.PI * split) : 0);
      paint(u, v, 28, 13, ink);
      paint(u + 1, v + 2, 26, 9, i % 2 ? gold : pink);
      paint(u + 1, v + 2, 26, 2, cream);
      paint(u + 2, v + 9, 24, 2, "#91284b");
      paint(u + 4, v + 5, 2, 2, ink);
      paint(u + 22, v + 5, 2, 2, ink);
      if (sparks && split > 0 && split < 1) paint(u + 12, v - 10 * split - 3, 4, 4, gold);
    }
  }
  paint(-130, -188, 260, 47, ink);
  paint(-127, -185, 254, 2, gold);
  paint(-127, -146, 254, 2, pink);
  for (let i = 0; i < 8; i++) paint(-125, -181 + i * 4, 250, 1, "#432551");
  for (const x of [-125, 120]) {
    paint(x, -181, 5, 31, "#634577");
    for (let i = 0; i < 4; i++) paint(x + 1, -179 + i * 8, 3, 3, split > 0 ? gold : pink);
  }
  lettering(paint, split > 0 ? "RIDE FREE" : "UNLOCK DOWNHILL", -174, 4, split > 0 ? gold : cream);
}

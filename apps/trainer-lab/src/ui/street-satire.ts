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

// Permute 25 groups of four roadside slots. Keep each cast member in place
// across sensor updates, browser restores and animation frames.
export function streetProp(city: City, index: number, side: number): RoadProp | undefined {
  if (index < 0) return;
  const group = Math.floor(index / 2);
  const slot = 2 * (index % 2) + Number(side > 0);
  if (slot !== (group * 3 + Math.floor(group / 5)) % 4) return;
  const rank = (group * 7) % 25;
  const block = Math.floor(group / 25);
  if (rank === 24) return rareSigns[block % rareSigns.length];
  if (rank >= 20) return ads[(block * 4 + rank - 20) % ads.length];
  if (rank % 4 === 3) return reactions[(Math.floor(rank / 4) + 5 * block) % reactions.length];
  return localScenes[city];
}

export function drawPaywall(p: Paint, view: View, effort: StreetEffort, still: boolean): void {
  const ahead = 135 - (view.meters % 900);
  if (ahead > 65 || ahead < -3) return;
  const [cx, y, d] = view.project(ahead, 0);
  const s = d / cameraDepth;
  const split = Math.min(1, Math.max(0, (11 - ahead) / 10));
  const sparks = !still && effort.pedaling;
  const paint: Paint = (x, v, w, h, c) => p(cx + x * s, y + v * s, w * s, h * s, c);
  for (const side of [-1, 1]) {
    const x = side * 169;
    paint(x - 5, -177, 10, 177, ink);
    paint(x - 3, -171, 3, 122, pink);
    paint(side > 0 ? 124 : -169, -167, 45, 6, ink);
    paint(x - 6, -57, 12, 57, ink);
    paint(x - 4, -54, 8, 48, pink);
    paint(x - 4, -49, 8, 6, cream);
    for (let i = 0; i < 6; i++) {
      const shift = split * (6 - i) * 28;
      const u = side * (14 + i * 28 + shift) - 14;
      const v = -44 + (sparks ? ((i % 3) - 1) * 24 * Math.sin(Math.PI * split) : 0);
      paint(u, v, 28, 13, ink);
      paint(u + 1, v + 2, 26, 9, i % 2 ? gold : pink);
      paint(u + 1, v + 2, 26, 2, cream);
      if (sparks && split > 0 && split < 1) paint(u + 12, v - 10 * split - 3, 4, 4, gold);
    }
  }
  paint(-130, -188, 260, 47, ink);
  paint(-127, -185, 254, 2, gold);
  paint(-127, -146, 254, 2, pink);
  lettering(paint, split > 0 ? "RIDE FREE" : "UNLOCK DOWNHILL", -174, 4, split > 0 ? gold : cream);
}

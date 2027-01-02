import type { RiderKit } from "../rider-kit";
import { rivalGap, rivals, circuitMeters } from "../arcade";

export function racePack(
  elapsed: number,
  meters: number,
  ghost?: number | null,
): { ahead: number; i: number; lane: number }[] {
  const gaps = rivals.map((_, i) => rivalGap(i, elapsed, meters));
  if (typeof ghost === "number") gaps.push(ghost - meters);
  return gaps
    .map((gap, i) => {
      const ahead = ((((gap + 10) % circuitMeters) + circuitMeters) % circuitMeters) - 10;
      if (i === rivals.length) return { ahead, i, lane: 1.35 };
      const line = [-1, 1, -0.26, -0.8, 0.75][i] ?? 0;
      const passing = Math.max(0, 1 - Math.abs(ahead) / 12);
      const lane = line + (Math.sign(line) * 1.18 - line) * passing * passing;
      return { ahead, i, lane };
    })
    .filter(({ ahead }) => ahead <= 130 && ahead >= -2)
    .sort((a, b) => b.ahead - a.ahead);
}

export function ghostKit(kit: RiderKit): RiderKit {
  return { ...kit, jersey: "#99e5fa", helmet: "#99e5fa", bike: "#99e5fa", shorts: "#4967fa" };
}

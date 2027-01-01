import { rivalGap, rivals, circuitMeters } from "../arcade";

export function racePack(
  elapsed: number,
  meters: number,
): { ahead: number; i: number; lane: number }[] {
  return rivals
    .map((_, i) => {
      const gap = rivalGap(i, elapsed, meters);
      const ahead = ((((gap + 10) % circuitMeters) + circuitMeters) % circuitMeters) - 10;
      const line = [-1, 1, -0.26, -0.8, 0.75][i] ?? 0;
      const passing = Math.max(0, 1 - Math.abs(ahead) / 12);
      const lane = line + (Math.sign(line) * 1.18 - line) * passing * passing;
      return { ahead, i, lane };
    })
    .filter(({ ahead }) => ahead <= 130 && ahead >= -2)
    .sort((a, b) => b.ahead - a.ahead);
}

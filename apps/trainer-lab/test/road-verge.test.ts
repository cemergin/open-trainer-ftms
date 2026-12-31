import { expect, it } from "vitest";
import { cities } from "../src/ui/circuit-map";
import { projection, type Paint } from "../src/ui/road";
import { vergeAccents, vergeRow } from "../src/ui/road-verge";

it("keeps animated shorelines and paving outside both curbs on every course", () => {
  for (const city of cities) {
    const view = projection(city, 130);
    const colors = [new Set<string>(), new Set<string>()] as const;
    for (let y = 97; y < 216; y += 0.5) {
      const [center, scale, distance] = view.row(y + 0.25);
      const paint: Paint = (x, _, w, h, color) => {
        if (x === 0 && w === 480) return; // full-width base coat under the pavement
        if (!(w > 0 && h > 0)) throw new Error("Invalid verge stroke");
        if (x + w <= center - 201 * scale + 1e-6) colors[0].add(color);
        else if (x >= center + 201 * scale - 1e-6) colors[1].add(color);
        else throw new Error(`Verge crossed the curb in ${city}`);
      };
      vergeRow(paint, view.track, y, center, scale, distance, 0.5);
    }
    for (const side of colors) expect(side.size).toBeGreaterThan(6);
  }
});

it("animates in place at fixed distance and reproduces the still frame", () => {
  for (const city of cities) {
    const view = projection(city, 12);
    function sample(time: number): number[] {
      const output: number[] = [];
      const draw: Paint = (x, y, w, h) => output.push(x, y, w, h);
      vergeAccents(draw, view, 20, time);
      return output;
    }
    const atRest = sample(0);
    expect(sample(1)).not.toEqual(atRest);
    expect(sample(0)).toEqual(atRest);
  }
});

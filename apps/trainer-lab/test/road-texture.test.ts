import { expect, it } from "vitest";
import { cities } from "../src/ui/circuit-map";
import { projection, type Paint } from "../src/ui/road";
import { roadTexture } from "../src/ui/road-texture";
import { waterfront } from "../src/ui/waterfront";

it("keeps the textured road and waterfront in their own layers across every course", () => {
  for (const city of cities) {
    for (const meters of [0, 21, 126, 977.35]) {
      const view = projection(city, meters);
      const check: Paint = (x, y, w, h) => {
        if (!(w > 0 && h > 0 && y >= 97)) throw new Error("Invalid road stroke in " + city);
        if (y >= 216) return; // Lower parts of the grates scroll past the canvas.
        const [cx, s] = view.row(y);
        if (Math.max(Math.abs(x - cx), Math.abs(x + w - cx)) > 182 * s)
          throw new Error("Texture crossed the curb in " + city);
      };
      roadTexture(check, view);
      waterfront(
        (x, y, w, h) => {
          if (!(w > 0 && h > 0 && x >= 0 && x + w <= 480 && y + h <= 97))
            throw new Error("Waterfront outside cache in " + city);
        },
        view.track,
        city === "Miami" ? 81 : 78,
      );
    }
  }
});

it("keeps surface marks at a fixed world position as the camera moves", () => {
  function patches(meters: number): number[][] {
    const view = projection("Tokyo", meters);
    const points: number[][] = [];
    roadTexture((x, y, w, _, color) => {
      if (color !== "#0c0c303d") return;
      const [cx, scale, distance] = view.row(y);
      // Compare the same open interval after inverse projection roundoff.
      if (distance > 6 + 1e-6 && distance < 12 - 1e-6)
        points.push([distance, (x - cx) / scale, w / scale].map((n) => Math.round(n * 10000)));
    }, view);
    return points;
  }
  const start = patches(0);
  expect(start).toHaveLength(35);
  expect(patches(5.5)).toEqual(start);
});

import { expect, it } from "vitest";
import { jacaranda } from "../src/ui/jacaranda";
import { bellasArtes } from "../src/ui/bellas-artes";
import { taqueria } from "../src/ui/taqueria";
import type { Paint } from "../src/ui/road";

function strokes(draw: (p: Paint, seconds: number) => void, seconds: number): Parameters<Paint>[] {
  const marks: Parameters<Paint>[] = [];
  draw((...mark) => marks.push(mark), seconds);
  return marks;
}

it("keeps the jacaranda rooted as blossom clusters sway and petals fall", () => {
  const start = strokes(jacaranda, 0);
  const later = strokes(jacaranda, 1);
  const trunk = ([x, y]: Parameters<Paint>): boolean => y > -12 && Math.abs(x) < 4 && y < -5;
  const flowers = ([, y]: Parameters<Paint>): boolean => y < -35;
  const petals = ([x, y]: Parameters<Paint>): boolean => Math.abs(x) > 12 && y > -23 && y < -4;
  expect(start.filter(trunk).length).toBeGreaterThan(5);
  expect(start.filter(trunk)).toEqual(later.filter(trunk));
  expect(start.filter(flowers)).not.toEqual(later.filter(flowers));
  expect(start.filter(petals)).not.toEqual(later.filter(petals));
  expect(strokes(jacaranda, 0)).toEqual(start);
});

it("separates the palace dome from the centre of the road and leaves room for traffic", () => {
  const palace = strokes(bellasArtes, 0);
  expect(Math.min(...palace.map(([x]) => x))).toBeGreaterThan(350);
  expect(Math.min(...palace.map(([, y]) => y))).toBeLessThan(15);
  expect(Math.max(...palace.map(([, y, , h]) => y + h))).toBeLessThan(78);
});

it("animates the aluminum hood independently of the grill", () => {
  const hood = ([, y]: Parameters<Paint>): boolean => y < -42;
  const start = strokes(taqueria, 0),
    later = strokes(taqueria, 1);
  expect(start.filter(hood)).not.toEqual(later.filter(hood));
  expect(start.filter(([, y]) => y > -35 && y < -21)).not.toEqual(
    later.filter(([, y]) => y > -35 && y < -21),
  );
});

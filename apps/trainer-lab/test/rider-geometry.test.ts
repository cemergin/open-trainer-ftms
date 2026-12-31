import { describe, expect, it } from "vitest";
import {
  bike,
  legPose,
  projectRider,
  thighLength,
  shinLength,
  type Point,
} from "../src/ui/rider-geometry";

function distance(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

describe("chase camera rider geometry", () => {
  it("keeps both wheels on the road at the same scale as the rider", () => {
    expect(distance(bike.axle, bike.front)).toBe(bike.wheelbase);
    for (const hub of [bike.axle, bike.front]) {
      const contact = projectRider([hub[0], 0]);
      expect(contact[1] - projectRider(hub)[1]).toBeCloseTo(bike.radius / 27.5);
    }
    expect(projectRider([0, 0])[1]).toBe(62);
    expect(projectRider(bike.front)[0]).toBeGreaterThan(projectRider(bike.bottom)[0]);
  });
  it("keeps the knee forward, limb lengths fixed and feet on opposite pedals for a full revolution", () => {
    for (let degree = 0; degree < 360; degree++) {
      const angle = (Math.PI * degree) / 180;
      const sin = Math.sin(angle),
        cos = Math.cos(angle);
      const { knee, ankle, pedal, heel, toe } = legPose(sin, cos);
      expect(distance(knee, bike.hip)).toBeCloseTo(thighLength);
      expect(distance(knee, ankle)).toBeCloseTo(shinLength);
      expect(knee[0]).toBeGreaterThan(bike.hip[0]);
      expect(distance(bike.bottom, pedal)).toBeCloseTo(bike.crank);
      expect(distance(pedal, legPose(-sin, -cos).pedal)).toBeCloseTo(2 * bike.crank);
      expect(distance(heel, toe)).toBeCloseTo(Math.hypot(253, 4));
      expect(toe[1]).toBeGreaterThan(0);
    }
  });
});

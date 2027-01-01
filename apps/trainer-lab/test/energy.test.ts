import { expect, it } from "vitest";
import { calorieEstimate } from "../src/ui/recap";
it("estimates measured work only and flags incomplete coverage", () => {
  expect(calorieEstimate(235.8, 1800, 1800)).toBe("≈ 236 kcal");
  expect(calorieEstimate(117.9, 900, 1800)).toBe("≈ 118 kcal (partial)");
  expect(calorieEstimate(0.24, 1, 1)).toBe("<1 kcal");
  expect(calorieEstimate(0, 0, 1800)).toBe("");
  expect(calorieEstimate(12, undefined, 1800)).toBe("");
});

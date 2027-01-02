import { describe, expect, it } from "vitest";
import { SESSIONS, createSession, isSessionId, sessionById, type SessionId } from "../src/sessions";

describe("Training sessions", () => {
  it("uses unique IDs, positive intervals and fixed, exact durations", () => {
    expect(new Set(SESSIONS.map((s) => s.id)).size).toBe(8);
    for (const { id, name, minutes } of SESSIONS) {
      expect(isSessionId(id)).toBe(true);
      const workout = createSession(id, 200);
      expect(workout).toMatchObject({ sessionId: id, name, seconds: minutes * 60 });
      expect(workout.steps.reduce((sum, step) => sum + step.seconds, 0)).toBe(workout.seconds);
      expect(workout.steps.every((s) => s.seconds > 0)).toBe(true);
      expect(workout.steps[0]?.effort).toBe("easy");
      expect(workout.steps.at(-1)?.effort).toBe("easy");
      expect(workout.spice).toBeUndefined();
    }
    expect(isSessionId("endurance")).toBe(false);
    expect(() => sessionById("xxx" as SessionId)).toThrow();
  });
  it("keeps 2 on / 2 off as five two-minute pairs, bookended by five-minute spins", () => {
    const plan = createSession("two-two", 200);
    expect(plan.steps.map((s) => s.seconds)).toEqual([300, ...Array(10).fill(120), 300]);
    expect(plan.steps.map((s) => s.watts)).toEqual([
      100, 220, 100, 220, 100, 220, 100, 220, 100, 220, 100, 90,
    ]);
    expect(createSession("two-two").referenceWatts).toBe(100);
    expect(createSession("two-two", 600).steps[1]?.watts).toBe(600);
  });
  it("applies the same reference to all efforts", () => {
    for (const [id, powers] of [
      ["social", [100, 120, 90]],
      ["recovery-ride", [80, 100, 80]],
      ["base", [110, 136, 90]],
      ["tempo-blocks", [110, 164, 100, 164, 90]],
      ["sweet-spot", [110, 180, 100, 180, 100, 180, 90]],
      [
        "over-unders",
        [110, 190, 210, 190, 210, 100, 190, 210, 190, 210, 100, 190, 210, 190, 210, 90],
      ],
    ] as const)
      expect(createSession(id, 200).steps.map((s) => s.watts)).toEqual(powers);
    for (const watts of [NaN, 24, 601, 200.5]) expect(() => createSession("base", watts)).toThrow();
  });
  it("allows no prescribed power for the 20-minute test", () => {
    const test = createSession("ftp-test", 255);
    expect(test.referenceWatts).toBeUndefined();
    expect(test.steps.every((s) => s.watts === 0)).toBe(true);
    expect(test.steps.slice(0, -2).reduce((n, s) => n + s.seconds, 0)).toBe(2700);
    expect(test.steps.at(-2)).toMatchObject({ name: "20 min time trial", seconds: 1200 });
    expect(test.steps.at(-1)?.seconds).toBe(600);
  });
});

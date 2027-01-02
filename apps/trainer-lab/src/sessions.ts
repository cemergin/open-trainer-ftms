import { trainerWatts, type Workout, type WorkoutStep } from "./workout";

type Block = readonly [
  minutes: number,
  percent: number,
  name: string,
  effort: WorkoutStep["effort"],
];
function repeat(count: number, work: Block[], recovery: Block): Block[] {
  return Array.from({ length: count }, (_, i) => [
    ...(i ? [recovery] : []),
    ...work.map(([minutes, pct, name, effort]): Block => [
      minutes,
      pct,
      `${name} ${i + 1} of ${count}`,
      effort,
    ]),
  ]).flat();
}
const spin: Block = [5, 45, "Spin down", "easy"];
const warm: Block = [10, 55, "Warm up", "easy"];
const reset: Block = [3, 50, "Recover", "easy"];

export const SESSIONS = [
  {
    id: "recovery-ride",
    name: "Recovery ride",
    minutes: 20,
    level: "Recovery",
    set: "10 min light · 50%",
    cue: "Keep pressure off the pedals. Finish fresher than you started.",
    tags: "easy spin rest active recovery",
    blocks: [
      [5, 40, "Ease in", "easy"],
      [10, 50, "Light legs", "easy"],
      [5, 40, "Ease out", "easy"],
    ],
  },
  {
    id: "social",
    name: "Social ride",
    minutes: 30,
    level: "Easy",
    set: "20 min café pace · 60%",
    cue: "A solo spin at group-ride pace. You should be able to talk in full sentences.",
    tags: "coffee cafe chat conversational group",
    blocks: [[5, 50, "Roll out", "easy"], [20, 60, "Café pace", "steady"], spin],
  },
  {
    id: "base",
    name: "Endurance",
    minutes: 60,
    level: "Aerobic",
    set: "40 min steady · 68%",
    cue: "Settle into an even rhythm. Back off if conversation starts to feel difficult.",
    tags: "base zone 2 z2 aerobic steady",
    blocks: [warm, [40, 68, "Endurance", "steady"], [10, 45, "Spin down", "easy"]],
  },
  {
    id: "two-two",
    name: "2 on / 2 off",
    minutes: 30,
    level: "Hard",
    set: "5 × 2 min hard · 110%",
    cue: "Two minutes hard, two easy. Aim for five matching efforts, with enough left for the last one.",
    tags: "2x2 2 by 2 2/2 two by two intervals repeats vo2",
    blocks: [
      [5, 50, "Warm up", "easy"],
      ...repeat(5, [[2, 110, "Push", "hard"]], [2, 50, "Spin easy", "easy"]),
      [2, 50, "Spin easy", "easy"],
      spin,
    ],
  },
  {
    id: "tempo-blocks",
    name: "2 × 10 tempo",
    minutes: 40,
    level: "Tempo",
    set: "5 min between · 82%",
    cue: "Stay seated and controlled. A little breathless, still able to speak a few words.",
    tags: "2x10 sustainable tempo",
    blocks: [warm, ...repeat(2, [[10, 82, "Tempo", "steady"]], [5, 50, "Reset", "easy"]), spin],
  },
  {
    id: "sweet-spot",
    name: "3 × 8 sweet spot",
    minutes: 45,
    level: "Sustained",
    set: "3 min between · 90%",
    cue: "Hold each eight evenly. Use the three easy minutes to let your breathing settle.",
    tags: "3x8 subthreshold sweetspot sustained",
    blocks: [warm, ...repeat(3, [[8, 90, "Sweet spot", "hard"]], reset), spin],
  },
  {
    id: "over-unders",
    name: "Over-unders",
    minutes: 45,
    level: "Hard",
    set: "3 × 8 min · 95 / 105%",
    cue: "Alternate two minutes just below threshold and two just above. Spin easy for three minutes between sets.",
    tags: "threshold over unders overunders race",
    blocks: [
      warm,
      ...repeat(
        3,
        [
          [2, 95, "Under", "steady"],
          [2, 105, "Over", "hard"],
          [2, 95, "Under", "steady"],
          [2, 105, "Over", "hard"],
        ],
        reset,
      ),
      spin,
    ],
  },
  {
    id: "ftp-test",
    name: "FTP test",
    minutes: 75,
    level: "Maximal",
    set: "20 min time trial · self-paced",
    cue: "For riders used to hard efforts. Start rested. Use gears or resistance to pace your best steady 20 minutes. Stop if you feel unwell.",
    tags: "functional threshold power assessment tt test benchmark",
    blocks: [
      [20, 0, "Warm up", "easy"],
      ...repeat(3, [[1, 0, "Fast legs", "steady"]], [1, 0, "Spin easy", "easy"]),
      [1, 0, "Spin easy", "easy"],
      [4, 0, "Settle in", "steady"],
      [5, 0, "5 min max effort", "hard"],
      [10, 0, "Recover", "easy"],
      [20, 0, "20 min time trial", "hard"],
      [10, 0, "Cool down", "easy"],
    ],
  },
] as const satisfies readonly {
  id: string;
  name: string;
  minutes: number;
  level: string;
  set: string;
  cue: string;
  tags: string;
  blocks: readonly Block[];
}[];
export type Session = (typeof SESSIONS)[number];
export type SessionId = Session["id"];
export function isSessionId(value: unknown): value is SessionId {
  return SESSIONS.some((s) => s.id === value);
}
export function sessionById(id: SessionId): Session {
  const session = SESSIONS.find((s) => s.id === id);
  if (!session) throw new Error("Choose an available session.");
  return session;
}
export function createSession(id: SessionId, reference = 100): Workout {
  if (!Number.isInteger(reference) || reference < 25 || reference > 600)
    throw new Error("Use a reference between 25 and 600 W.");
  const session = sessionById(id);
  const steps = session.blocks.map(([minutes, pct, name, effort]) => ({
    name,
    effort,
    seconds: minutes * 60,
    watts: trainerWatts((reference * pct) / 100),
  }));
  return {
    name: session.name,
    sessionId: id,
    seconds: session.minutes * 60,
    steps,
    ...(id === "ftp-test" ? {} : { referenceWatts: reference }),
  };
}

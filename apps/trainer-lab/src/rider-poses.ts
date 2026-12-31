// Stable IDs are stored with the rider's kit. Each row changes the posture,
// each column changes how the head, neck and jersey read from behind.
const stances = [
  // name, forward reach, shoulder drop, elbow spread, shoulder width, stroke roll
  ["Pursuit", 0, 0, 0, 1, 1],
  ["Breakaway", 1.65, 2.65, 0.85, 1.04, 1.25],
  ["Climber", -1.5, -1.2, -0.65, 0.92, 1.3],
  ["Sprinter", 1.25, 3.35, 2.3, 1.12, 1.55],
  ["Tour", -0.9, -0.75, 1.35, 1.1, 0.78],
  ["Aero", 1.95, 3.8, -1.05, 0.9, 0.72],
  ["Rouleur", 0.65, 0.65, 1.55, 1.14, 0.9],
  ["Tempo", 0.25, 1.65, -1.1, 0.94, 0.82],
  ["Attack", 2.3, 1.1, 0.3, 1.06, 1.42],
  ["Endurance", -1.65, 1.1, 0.8, 1, 1.02],
] as const;
const profiles = [
  // name, rightward lean, shell scale, neck extension
  ["Anime", 1.03, 1, 0],
  ["Arcade", 0.12, 0.9, 0.28],
  ["Cartoon", 1.42, 1.22, -1.3],
  ["Manga", 0.47, 0.96, -1.33],
  ["Neon", 1.36, 0.94, 0.72],
] as const;

export const riderStyles = profiles.map(([style]) => style);
export interface RiderPose {
  id: number;
  stance: (typeof stances)[number][0];
  profile: (typeof profiles)[number][0];
  reach: number;
  drop: number;
  spread: number;
  width: number;
  roll: number;
  lean: number;
  scale: number;
  neck: number;
  rimLight?: boolean;
}
const studies: RiderPose[] = stances.flatMap(([stance, reach, drop, spread, width, roll], row) =>
  profiles.map(([profile, lean, scale, neck], column) => ({
    id: row * profiles.length + column + 1,
    stance,
    profile,
    reach,
    drop,
    spread,
    width,
    roll,
    lean,
    scale,
    neck,
  })),
);
const climber = studies.find((p) => p.stance === "Climber" && p.profile === "Anime");
const tour = studies.find((p) => p.stance === "Tour" && p.profile === "Anime");
if (!climber || !tour) throw new Error("Missing source stances for Alpine Glow");

// Preserve existing swatch IDs. Widen the shoulder caps and let the elbows
// open halfway toward Tour while retaining the Climber cadence and reach.
export const alpine: RiderPose = {
  ...climber,
  id: 51,
  width: tour.width,
  spread: (climber.spread + tour.spread) / 2,
  rimLight: true,
};
export const poses: readonly RiderPose[] = [...studies, alpine];
export const alpineComparison = [climber, alpine, tour, riderPose(15)];
export function isPose(value: unknown): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= poses.length
  );
}
export function riderPose(id = 1): RiderPose {
  const pose = poses[id - 1] ?? poses[0];
  if (!pose) throw new Error("Missing rider poses");
  return pose;
}
export function poseName(pose: RiderPose): string {
  if (pose.id === alpine.id) return "51 · Alpine Glow";
  return String(pose.id).padStart(2, "0") + " · " + pose.stance + " " + pose.profile;
}

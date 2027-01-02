import { parseWeek, type TrainingWeek } from "../training-week";
import { thisMonday } from "../week-calendar";

const legacy = "open-trainer:week:v1";
const dated = "open-trainer:week:v2:";
const repeats = "open-trainer:repeats:v1";
const maxBytes = 32000;

// Changes to a repeating schedule take effect from the selected Monday.
// A dated edit always wins, and the original v1 template remains intact.
function rules(): Record<string, string | null> {
  const raw = localStorage.getItem(repeats);
  if (!raw) return {};
  const value: unknown = JSON.parse(raw);
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.entries(value).some(
      ([date, plan]) =>
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || !(plan === null || typeof plan === "string"),
    )
  )
    throw new Error("Invalid repeating schedule.");
  return value as Record<string, string | null>;
}
export function repeatingWeek(monday: string): TrainingWeek | null {
  const saved = rules();
  const from = Object.keys(saved)
    .filter((key) => key <= monday)
    .sort()
    .at(-1);
  const raw = from ? saved[from] : localStorage.getItem(legacy);
  return raw ? parseWeek(raw) : null;
}
export function repeatWeek(plan: TrainingWeek | null, monday: string): void {
  localStorage.setItem(
    repeats,
    JSON.stringify({ ...rules(), [monday]: plan ? JSON.stringify(plan) : null }),
  );
}
export function onWeekChange(refresh: () => void): void {
  window.addEventListener("storage", ({ key }) => {
    if (!key || key === programs || key === legacy || key === repeats || key.startsWith(dated))
      refresh();
  });
}
export function loadWeek(monday = thisMonday()): TrainingWeek | null {
  const raw = localStorage.getItem(dated + monday) ?? scheduled()[monday] ?? null;
  return raw === null ? repeatingWeek(monday) : parseWeek(raw);
}
export function saveWeek(plan: TrainingWeek, monday = thisMonday()): void {
  localStorage.setItem(dated + monday, JSON.stringify(plan));
}
export async function readWeek(file: File): Promise<TrainingWeek> {
  if (file.size > maxBytes) throw new Error("Choose a week file under 32 KB.");
  return parseWeek(await file.text());
}

// Store a block in one write. Individual edits always take precedence.
const programs = "open-trainer:programs:v1";
function scheduled(): Record<string, string> {
  const data: unknown = JSON.parse(localStorage.getItem(programs) ?? "{}");
  if (
    !data ||
    Array.isArray(data) ||
    typeof data !== "object" ||
    Object.entries(data).some(
      ([key, v]) => !/^\d{4}-\d{2}-\d{2}$/.test(key) || typeof v !== "string",
    )
  )
    throw new Error("Invalid training calendar.");
  return data as Record<string, string>;
}
export function hasDatedWeek(monday: string): boolean {
  return localStorage.getItem(dated + monday) !== null || Object.hasOwn(scheduled(), monday);
}
export function saveProgram(entries: { monday: string; week: TrainingWeek }[]): void {
  const calendar = scheduled();
  for (const { monday, week } of entries) {
    if (monday < thisMonday() || hasDatedWeek(monday)) throw new Error("Week already scheduled.");
    calendar[monday] = JSON.stringify(week);
  }
  localStorage.setItem(programs, JSON.stringify(calendar));
}

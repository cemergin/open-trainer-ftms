import { parseWeek, type TrainingWeek } from "../training-week";

const key = "open-trainer:week:v1";
const maxBytes = 32000;

export function loadWeek(): TrainingWeek | null {
  const raw = localStorage.getItem(key);
  return raw === null ? null : parseWeek(raw);
}
export function saveWeek(plan: TrainingWeek): void {
  localStorage.setItem(key, JSON.stringify(plan));
}
export async function readWeek(file: File): Promise<TrainingWeek> {
  if (file.size > maxBytes) throw new Error("Choose a week file under 32 KB.");
  return parseWeek(await file.text());
}

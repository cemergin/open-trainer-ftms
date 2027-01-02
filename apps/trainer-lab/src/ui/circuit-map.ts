import { circuitMeters, rivals, rivalGap } from "../arcade";

export const cities = [
  "Miami",
  "Tokyo",
  "Istanbul",
  "New York",
  "Los Angeles",
  "Amsterdam",
  "Athens",
  "Bangkok",
  "Paris",
  "London",
  "Hong Kong",
  "Shanghai",
  "Moscow",
  "Sydney",
  "Rio de Janeiro",
  "Singapore",
  "San Francisco",
  "Cairo",
  "Ciudad de México",
] as const;
export type City = (typeof cities)[number];

export const cinematicCity = "Nevşehir";
export const courses = [...cities, cinematicCity] as const;
export type Course = (typeof courses)[number];

export function namedCourse(selection: string | null): Course | undefined {
  if (selection === "CDMX") return "Ciudad de México";
  if (selection === "Rio") return "Rio de Janeiro";
  return courses.find((name) => name === selection);
}

export function addCourses(select: HTMLSelectElement): void {
  const cinema = document.createElement("optgroup");
  cinema.label = "Cinematic";
  cinema.append(new Option(cinematicCity, cinematicCity));
  const arcade = document.createElement("optgroup");
  arcade.label = "Pixel";
  for (const name of cities) arcade.append(new Option(name, name));
  select.append(cinema, arcade);
}

export function cityForLap(selection: string, lap: number): Course {
  return namedCourse(selection) ?? courses[(lap - 1) % courses.length] ?? "Miami";
}

const points = [
  [26, 82],
  [54, 46],
  [85, 45],
  [112, 23],
  [141, 16],
  [200, 30],
  [219, 55],
  [204, 84],
  [174, 89],
  [137, 69],
  [114, 75],
  [99, 104],
  [72, 116],
  [26, 108],
  [26, 82],
] as const;

function path(): { x: number; y: number; distance: number }[] {
  const route = [{ x: 26, y: 82, distance: 0 }];
  let length = 0;
  for (const [x, y] of points.slice(1)) {
    const last = route[route.length - 1];
    if (last) length += Math.hypot(last.x - x, last.y - y);
    route.push({ x, y, distance: length });
  }
  return route.map((p) => ({ ...p, distance: (p.distance * circuitMeters) / length }));
}
const route = path();

function coordinate(meters: number): [number, number] {
  const distance = meters % circuitMeters;
  const i = route.findIndex((p) => p.distance > distance);
  const a = route[i - 1],
    b = route[i];
  if (!a || !b) return [26, 82];
  const f = (distance - a.distance) / (b.distance - a.distance);
  return [a.x + f * (b.x - a.x), a.y + f * (b.y - a.y)];
}

export function createMap(
  canvas: HTMLCanvasElement,
): (elapsed: number, meters: number, ghost?: number | null) => void {
  const context = canvas.getContext("2d");
  if (!context) return () => undefined;
  const ctx = context;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const routePath = new Path2D();
  for (const [x, y] of points) routePath.lineTo(x, y);
  function dot(meters: number, radius: number, color: string): void {
    ctx.beginPath();
    ctx.arc(...coordinate(meters), radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#10112b";
    ctx.stroke();
  }
  return (elapsed, meters, ghost) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#7878ad";
    ctx.lineWidth = 8;
    ctx.stroke(routePath);
    ctx.beginPath();
    for (const node of route)
      if (node.distance <= meters % circuitMeters) ctx.lineTo(node.x, node.y);
    ctx.lineTo(...coordinate(meters));
    ctx.strokeStyle = "#69ecff";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = "white";
    ctx.fillRect(16, 80, 22, 4);
    rivals.forEach((_, i) => dot(rivalGap(i, elapsed, 0), 5, "#ff83ba"));
    if (typeof ghost === "number") {
      ctx.beginPath();
      ctx.arc(...coordinate(ghost), 13, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#99e5fa";
      ctx.stroke();
    }
    dot(meters, 9, "#c2fc72");
  };
}

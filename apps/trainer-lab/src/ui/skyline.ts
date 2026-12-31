import type { City as TourCity } from "./circuit-map";
import { amsterdam, athens, bangkok, losAngeles } from "./landmarks";
import { drawWorldSkyline, isWorldCity, worldSun, type WorldCity } from "./world-skylines";
import { hongKong, london, moscow, paris, shanghai } from "./world-tour";

type City = Exclude<TourCity, "Miami" | WorldCity>;
type Paint = (x: number, y: number, w: number, h: number, color: string) => void;

const ink = "#171339",
  cyan = "#65f9ff",
  pink = "#ff4f96",
  gold = "#ffcd73",
  pearl = "#fff3bd";
const palettes = {
  Paris: {
    sky: ["#422475", "#a950ad", "#ec8395", "#ffcb89"],
    sun: 166,
    light: gold,
    haze: "#85407a",
    sea: "#532666",
  },
  London: {
    sky: ["#141639", "#503b83", "#a070b7", "#f3849d"],
    sun: 264,
    light: "#ffa185",
    haze: "#513e80",
    sea: "#313161",
  },
  "Hong Kong": {
    sky: ["#040e38", "#0d3a79", "#09698d", "#00c7b5"],
    sun: 221,
    light: "#71e8ed",
    haze: "#245184",
    sea: "#072859",
  },
  Shanghai: {
    sky: ["#1f0b5c", "#4f20a0", "#bd238e", "#ff6e6e"],
    sun: 270,
    light: "#ff80cb",
    haze: "#77228d",
    sea: "#39185c",
  },
  Moscow: {
    sky: ["#191757", "#584699", "#ba69ad", "#ffaa68"],
    sun: 285,
    light: "#ffb686",
    haze: "#634180",
    sea: "#222e64",
  },
  "Los Angeles": {
    sky: ["#491657", "#bf396c", "#ff885f", "#ffe59a"],
    sun: 271,
    light: "#ff9a56",
    haze: "#c4496d",
    sea: "#61215c",
  },
  Amsterdam: {
    sky: ["#0b1e55", "#17608d", "#70cdc2", "#ffb393"],
    sun: 277,
    light: "#ffad66",
    haze: "#556696",
    sea: "#15446d",
  },
  Athens: {
    sky: ["#193a91", "#546fe3", "#ff97b8", "#ffe299"],
    sun: 195,
    light: "#fcb587",
    haze: "#a462a2",
    sea: "#1959a0",
  },
  Bangkok: {
    sky: ["#25103e", "#85198c", "#e346a5", "#ffa94e"],
    sun: 182,
    light: "#ffba32",
    haze: "#a92d80",
    sea: "#541568",
  },
  Tokyo: {
    sky: ["#241153", "#6729a8", "#ef439a", "#ff9872"],
    sun: 143,
    light: pink,
    haze: "#913d89",
    sea: "#4f2d87",
  },
  Istanbul: {
    sky: ["#382487", "#9b47b0", "#ff797e", "#ffcc78"],
    sun: 302,
    light: gold,
    haze: "#ba537d",
    sea: "#713587",
  },
  "New York": {
    sky: ["#090e41", "#1f2894", "#416ae6", "#36dce7"],
    sun: 295,
    light: cyan,
    haze: "#3556b4",
    sea: "#163080",
  },
};

export function lightPosition(city: TourCity): number {
  if (city === "Miami") return 295;
  return isWorldCity(city) ? worldSun(city) : palettes[city].sun;
}

// Deterministic pixel placement keeps the view identical across remounts.
function random(i: number): number {
  const n = 8734 * Math.sin(13.51 * i + 1.7);
  return n - Math.floor(n);
}

function sky(ctx: CanvasRenderingContext2D, p: Paint, city: City): void {
  const { sky: colors, sun, light } = palettes[city];
  const gradient = ctx.createLinearGradient(0, 0, 0, 78);
  colors.forEach((color, i) => gradient.addColorStop(i / 3, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 480, 78);
  for (let i = 0; i < 102; i++) {
    const x = random(i) * 480,
      y = random(i + 400) * 46;
    if (i % 12 === 0) {
      p(x - 1, y, 3, 1, "#ffffff99");
      p(x, y - 2, 1, 5, "#ffffff99");
    }
    p(x, y, 0.5, 0.5, i % 2 ? "#fff3fd" : "#ffddff77");
  }
  const moon = ["New York", "Amsterdam", "London", "Hong Kong"].includes(city);
  const cy = moon ? 29 : 45,
    radius = moon ? 17 : 31;
  for (let y = -radius - 7; y <= radius + 7; y++) {
    const edge = Math.floor(Math.sqrt((radius + 7) ** 2 - y * y));
    p(sun - edge, cy + y, edge * 2 + 1, 1, light + "31");
    if (Math.abs(y) > radius || (!moon && y > 0 && y % 6 < y / 12)) continue;
    const half = Math.floor(Math.sqrt(radius * radius - y * y));
    p(sun - half, cy + y, half * 2 + 1, 1, moon ? "#adffff" : y > 10 ? gold : pearl);
  }
  for (let i = 0; i < 14; i++) {
    const x = random(i + 83) * 480,
      y = 17 + random(i + 41) * 38;
    p(x - 21, y, 52, 1, "#ffe7ed77");
    p(x - 9, y - 2, 30, 2, light + "77");
    p(x, y - 4, 12, 2, light + "77");
    p(x + 15, y + 3, 21, 1, "#fff9ff66");
  }
}

function tokyo(p: Paint): void {
  // Snow on Fuji, behind the far bank.
  for (let i = -79; i <= 79; i++) {
    const y = 33 + Math.max(0, Math.abs(i) - 6) * 0.55 + random(i) * 1.3;
    p(144 + i, y, 1, 78 - y, i > 0 ? "#833b99" : "#a743a3");
    if (Math.abs(i) < 23)
      p(144 + i, y, 1, Math.max(1, 46 - y - random(i + 1) * 6), i > 0 ? "#f6b1d6" : pearl);
  }
}

function tower(p: Paint, x: number): void {
  p(x, 5, 1, 21, pearl);
  p(x, 4, 1, 3, pink);
  for (let y = 13; y < 78; y++) {
    const width = 1 + Math.floor((y - 13) ** 2 / 230);
    const color = y % 13 < 5 ? pearl : "#ff624a";
    for (const d of [-1, 1]) {
      p(x + d * width - 1, y, 3, 1, "#b52865");
      p(x + d * width, y, 1, 1, color);
      if (y < 65) p(x + width * d * ((y % 8) / 4 - 1), y, 1, 1, gold);
    }
    if (y % 8 === 0 && y <= 64) p(x - width, y, 2 * width, 1, color);
  }
  for (const y of [30, 49]) {
    const w = y === 30 ? 5 : 10;
    p(x - w, y, 2 * w + 1, 5, ink);
    p(x - w, y, 2 * w + 1, 1, gold);
    p(x - w + 1, y + 2, 2 * w - 1, 1, pearl);
    p(x - w, y + 4, 2 * w + 1, 1, pink);
  }
}

function istanbul(p: Paint): void {
  for (let x = 160; x < 480; x++) {
    const t = (x - 218) / 172;
    const y = 24 + Math.min(37, Math.abs(t * (1 - t)) * 130);
    if (x % 6 === 0) p(x, y, 1, 62 - y, "#562355");
    p(x, y, 1, 2, ink);
    p(x, y, 1, 1, gold);
    p(x, 62, 1, 4, ink);
    p(x, 62, 1, 1, x % 4 ? pink : pearl);
  }
  for (const x of [218, 390]) {
    p(x - 3, 19, 7, 60, ink);
    p(x, 21, 2, 39, "#994266");
    p(x + 3, 20, 1, 57, pink);
    p(x - 3, 18, 7, 1, pearl);
  }
  const dome = (x: number, y: number, r: number): void => {
    p(x, y - r - 6, 1, 7, ink);
    p(x, y - r - 6, 1, 1, gold);
    for (let dx = -r; dx <= r; dx++) {
      const top = y - Math.round(Math.sqrt(r * r - dx * dx));
      p(x + dx, top, 1, 78 - top, ink);
      if (dx > 0) p(x + dx, top, 1, 1, pink);
      if (dx % 4 === 0) p(x + dx, y + 2, 2, 3, gold);
    }
    p(x - r - 2, y, 2 * r + 5, 1, "#7a427b");
  };
  dome(94, 54, 21);
  dome(71, 65, 14);
  dome(117, 65, 14);
  dome(94, 67, 11);
  for (const x of [43, 62, 126, 145]) {
    const top = x === 43 || x === 145 ? 26 : 15;
    p(x - 1, top + 9, 3, 69 - top, ink);
    p(x, top, 1, 10, ink);
    p(x, top, 1, 1, gold);
    for (const y of [top + 13, top + 22, top + 31]) {
      p(x - 3, y, 7, 2, ink);
      p(x - 2, y, 5, 1, gold);
    }
  }
}

function manhattan(p: Paint): void {
  // Art Deco stepped crown, illuminated ribs and antenna.
  const x = 128;
  for (let i = 0; i < 6; i++) {
    const w = 2 + i * 3,
      y = 16 + i * 9;
    p(x - w, y, w * 2 + 1, 78 - y, ink);
    p(x - w, y, w * 2 + 1, 1, i < 3 ? pink : cyan);
    for (let dx = 1 - w; dx < w; dx += 3) p(x + dx, y + 2, 1, 7, i < 3 ? gold : "#6156c8");
  }
  p(x, 3, 1, 17, pearl);
  p(x, 3, 1, 2, pink);
  p(379, 15, 1, 30, cyan);
  for (let i = 0; i < 7; i++) {
    const w = 2 + i * 2,
      y = 24 + i * 4;
    p(379 - w, y, w * 2 + 1, 78 - y, ink);
    for (let dx = -w; dx <= w; dx++)
      p(379 + dx, y + (dx * dx) / (w * 4), 1, 1, dx % 3 ? cyan : pearl);
  }
}

function buildings(p: Paint, city: City, near: boolean): void {
  const { light, haze } = palettes[city];
  for (let x = -5; x < 480;) {
    const width = 6 + Math.floor(random(x + 5) * (near ? 14 : 7));
    const space =
      city === "New York" || city === "Tokyo" ? Math.min(1, Math.abs(x - 240) / 148) : 0.15;
    const h = 4 + Math.floor(random(x + 10) * (near ? 29 : 48) * (0.28 + space));
    const y = 78 - h;
    const color = near ? (x % 2 ? ink : "#302063") : haze;
    p(x, y, width, h, color);
    p(x + 2, y - 3, width / 2, 3, color);
    if (x % 3 === 0) {
      p(x + 3, y - 8, 1, 5, color);
      p(x + 3, y - 8, 1, 1, pink);
    }
    p(x + width - 1, y, 1, h, near ? light : "#ffb8f477");
    for (let j = 3; j < h; j += 4) {
      for (let i = 2; i < width - 2; i += 4) {
        const t = random((i + x) * 111 + j);
        if (t < 0.5) continue;
        p(x + i, y + j, 2, 1, near ? (t > 0.87 ? gold : t > 0.7 ? cyan : "#955adc") : "#ffc9d688");
      }
    }
    x += width;
  }
}

function water(p: Paint, city: City): void {
  const { sun, light, sea } = palettes[city];
  p(0, 78, 480, 19, sea);
  p(0, 78, 480, 2, ink);
  for (let i = 0; i < 500; i++) {
    const x = random(i) * 480,
      y = 79 + random(i + 301) * 17;
    p(x, y, 1 + random(i + 21) * 11, 0.5, i % 3 ? ink + "77" : light + "7a");
  }
  for (let i = 0; i < 67; i++) {
    const y = random(i + 110) * 17;
    p(
      sun + (random(i + 21) - 0.5) * (36 - y) - 5,
      80 + y,
      random(i + 41) * 13 + 2,
      1,
      i % 3 ? light : pearl,
    );
  }
}

const foreground: Record<City, (p: Paint) => void> = {
  Tokyo: (p) => {
    tower(p, 338);
    buildings(p, "Tokyo", true);
  },
  Istanbul: (p) => {
    buildings(p, "Istanbul", true);
    istanbul(p);
  },
  "New York": (p) => {
    manhattan(p);
    buildings(p, "New York", true);
  },
  Paris: paris,
  London: london,
  "Hong Kong": hongKong,
  Shanghai: shanghai,
  Moscow: moscow,
  "Los Angeles": losAngeles,
  Amsterdam: amsterdam,
  Athens: athens,
  Bangkok: bangkok,
};

export function drawSkyline(ctx: CanvasRenderingContext2D, city: Exclude<TourCity, "Miami">): void {
  if (isWorldCity(city)) {
    drawWorldSkyline(ctx, city);
    return;
  }
  const pixel: Paint = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    const left = Math.round(x * 2);
    const top = Math.round(y * 2);
    ctx.fillRect(
      left / 2,
      top / 2,
      (Math.round((x + w) * 2) - left) / 2,
      (Math.round((y + h) * 2) - top) / 2,
    );
  };
  ctx.save();
  sky(ctx, pixel, city);
  if (city === "Tokyo") tokyo(pixel);
  buildings(pixel, city, false);
  foreground[city](pixel);
  water(pixel, city);
  ctx.restore();
}

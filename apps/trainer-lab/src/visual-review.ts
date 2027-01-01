import { cyclist as cinematicRider, uniform } from "./ui/nevsehir/rider";
import { valleyView } from "./ui/nevsehir/valley";
import { courseArt } from "./ui/nevsehir/assets";
import { closeUp } from "./ui/nevsehir/market";
import { musician } from "./ui/street-musician";
import { firstCameoMeters, paywallMeters, streetEffort } from "./ui/street-satire";
import { localScenes } from "./ui/street-cities";
import { ads, rareSigns, reactions } from "./ui/street-ads";
import type { RoadProp } from "./ui/scene-scale";
import { poses as riderOptions, poseName, riderPose } from "./rider-poses";
import { openGallery } from "./ui/rider-gallery";
import { loadKit, saveKit, downloadText } from "./services";
import { createScene, type Frame } from "./ui/circuit-art";
import {
  cities,
  courses,
  addCourses,
  namedCourse,
  cityForLap,
  cinematicCity,
} from "./ui/circuit-map";
import { startAngle } from "./ui/rider-geometry";
import { cyclist } from "./ui/cyclist";
import { byId } from "./ui/dom";
import { FrameClock } from "./ui/animation";
import { roads } from "./ui/road";
import "./visual-review.css";

let kit = loadKit();
let kitSaved = true;
const stage = byId("stage", HTMLCanvasElement);
const draw = createScene(stage, measure);
const city = byId("location", HTMLSelectElement);
const moment = byId("moment", HTMLSelectElement);
const play = byId("play", HTMLButtonElement);
const loop = byId("loop", HTMLButtonElement);
const gallery = byId("gallery", HTMLButtonElement);
gallery.textContent = `Browse ${riderOptions.length} riders`;
const meters = [0, 39, 112, 989, 8, 64, 6.35, 20.8, firstCameoMeters, paywallMeters - 22, 946];
const rubric = {
  Definition: "Read both digits on the moving rider at normal size. Check stair steps and edges.",
  Detail: "Recognize the kit, wheels, landmark and road surface independently.",
  Beauty: "Look for depth, balanced light, a clear horizon and a strong focal point.",
  Style: "Check the lighting, material colors and cycling silhouette.",
  Taste: "Make sure scenery leaves room for the rider, diamonds and race information.",
  Animation: "Watch pedal arcs, road flow, spoke motion, passing riders and the pickup burst.",
};

function frame(t = 0, distance = 0): Frame {
  const start = meters[moment.selectedIndex] ?? 0;
  const angle = startAngle + t * 3 * Math.PI;
  const m = start + distance;
  return {
    effort: streetEffort(90, 165, 165, Math.sin(angle)),
    meters: m,
    speedKph: 25.2,
    elapsed: start / 7 + t,
    city: cityForLap(city.value, 1),
    still: false,
    phase: Math.sin(angle),
    pedalReach: Math.cos(angle),
    kit,
    boost: moment.selectedIndex === 2,
    hard: moment.selectedIndex === 10,
    pickupAge: m >= 40 && start === 39 ? (m - 40) / 7 : -1,
  };
}

function cinematicPoses(): void {
  const target = byId("poses");
  target.replaceChildren();
  const view = valleyView(0, true);
  void courseArt().then(
    ({ jersey }) => {
      if (city.value !== cinematicCity) return;
      const sprite = uniform(jersey, kit);
      const poses = [];
      for (let i = 0; i < 8; i++) {
        const canvas = document.createElement("canvas");
        canvas.width = 336;
        canvas.height = 560;
        canvas.style.imageRendering = "auto";
        canvas.setAttribute("aria-label", "Pedal angle " + String(i * 45) + " degrees");
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const angle = (i * Math.PI) / 4;
        ctx.scale(4, 4);
        ctx.translate(42 - view.project(0).x, -68);
        cinematicRider(ctx, view, kit, sprite, 0, 0, Math.sin(angle), Math.cos(angle), 0);
        // Fade the cast shadow into the contact sheet before the next tile.
        ctx.resetTransform();
        ctx.globalCompositeOperation = "destination-in";
        ctx.scale(4, 4);
        for (const edge of [
          ctx.createLinearGradient(68, 0, 84, 0),
          ctx.createLinearGradient(0, 133, 0, 140),
        ]) {
          edge.addColorStop(0, "#000");
          edge.addColorStop(1, "#0000");
          ctx.fillStyle = edge;
          ctx.fillRect(0, 0, 84, 140);
        }
        poses.push(canvas);
      }
      target.replaceChildren(...poses);
      if (location.hash === "#poses") target.scrollIntoView();
    },
    () => {
      if (city.value === cinematicCity) target.textContent = "Rider preview unavailable.";
    },
  );
}

function poses(): void {
  if (city.value === cinematicCity) {
    cinematicPoses();
    return;
  }
  byId("poses").replaceChildren();
  const bounds: number[] = [];
  for (let i = 0; i < 8; i++) {
    const pose = document.createElement("canvas");
    pose.width = 336;
    pose.height = 420;
    const ctx = pose.getContext("2d");
    if (!ctx) return;
    const angle = (i * Math.PI) / 4;
    let bottom = 0;
    cyclist(
      (x, y, w, h, c) => {
        bottom = Math.max(bottom, y + h);
        ctx.fillStyle = c;
        ctx.fillRect(
          Math.round(x),
          Math.round(y),
          Math.max(1, Math.round(x + w) - Math.round(x)),
          Math.max(1, Math.round(y + h) - Math.round(y)),
        );
      },
      136,
      396,
      12,
      kit,
      Math.sin(angle),
      Math.cos(angle),
    );
    bounds.push(bottom);
    byId("poses").append(pose);
  }
  byId("geometry").textContent =
    "Rear tyre drift across 8 poses · " +
    (Math.max(...bounds) - Math.min(...bounds)).toFixed(1) +
    " px";
}

function roadsideDetails(): void {
  const drawCards = new Map<Element, (time: number) => void>();
  const visible = new Set<Element>();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = byId("toggle-scenery", HTMLButtonElement);
  let playing = !reduced.matches;
  let request = 0,
    previous = 0,
    time = 1;
  // Only animate cards on screen. Freeze the clock when the gallery is hidden.
  function tick(now: number): void {
    if (now - previous >= 1000 / 24) {
      time += Math.min(100, now - previous) / 1000;
      previous = now;
      for (const card of visible) drawCards.get(card)?.(time);
    }
    request = requestAnimationFrame(tick);
  }
  function sync(): void {
    toggle.textContent = playing ? "Pause motion" : "Play motion";
    cancelAnimationFrame(request);
    if (playing && visible.size && !document.hidden) {
      previous = performance.now();
      request = requestAnimationFrame(tick);
    }
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    sync();
  });
  toggle.onclick = () => {
    playing = !playing;
    sync();
  };
  reduced.onchange = () => {
    playing = !reduced.matches;
    sync();
  };
  document.addEventListener("visibilitychange", sync);
  sync();
  function card(name: string, items: (RoadProp | undefined)[], dest: string, href?: string): void {
    const link = document.createElement(href ? "a" : "figure");
    if (href) link.setAttribute("href", href);
    if (dest === "objects" && name === "Ciudad de México") link.id = "cdmx";
    if (items[0]?.draw === musician) link.id = "musician";
    const canvas = document.createElement("canvas");
    canvas.width = dest === "objects" ? 720 : 416;
    canvas.height = 324;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const sky = ctx.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, "#635a98");
    sky.addColorStop(1, "#ffbf9e");
    const width = canvas.width / items.length;
    const render = (time: number): void => {
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, canvas.width, 324);
      ctx.fillStyle = "#564976";
      ctx.fillRect(0, 278, canvas.width, 46);
      items.forEach((item, index) => {
        if (!item) return;
        const cx = width * (index + 0.5);
        const scale = item.unit * Math.min((width - 34) / item.width, 270 / item.height);
        ctx.fillStyle = "#30264e";
        ctx.beginPath();
        ctx.ellipse(cx, 294, (0.38 * item.width * scale) / item.unit, 6, 0, 0, 2 * Math.PI);
        ctx.fill();
        item.draw(
          (x, y, w, h, c) => {
            const left = Math.round(x * scale),
              top = Math.round(y * scale);
            ctx.fillStyle = c;
            ctx.fillRect(
              cx + left,
              294 + top,
              Math.max(1, Math.round((x + w) * scale) - left),
              Math.max(1, Math.round((y + h) * scale) - top),
            );
          },
          time + index * 2,
          dest === "objects"
            ? undefined
            : streetEffort(105, 200, 200, Math.sin(time * 3.5 * Math.PI)),
        );
      });
    };
    render(time);
    drawCards.set(canvas, render);
    observer.observe(canvas);
    link.append(canvas, name);
    byId(dest).append(link);
  }
  const market = byId("nevsehir");
  const cards = [
    ["carpets", "Kilim stall", "Pack start"],
    ["nazar", "Nazar tree", "Pack start"],
    ["pottery", "Avanos pottery", "Under the arch"],
    ["tea", "Çay cart", "Corner exit"],
    ["fruit", "Apricot wagon", "Diamond"],
    ["lavender", "Wild lavender", "Slipstream"],
    ["spires", "Fairy chimneys", "Diamond"],
    ["olive", "Olive grove", "Roadside shadows"],
    ["fans", "Cheering section", "Cheering section"],
  ] as const;
  void courseArt().then(
    (art) => {
      for (const [kind, title, scene] of cards) {
        const a = document.createElement("a");
        a.href =
          "?city=" + encodeURIComponent(cinematicCity) + "&moment=" + encodeURIComponent(scene);
        const canvas = document.createElement("canvas");
        canvas.width = 480;
        canvas.height = 410;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        const draw = (t: number): void => {
          ctx.clearRect(0, 0, 480, 410);
          closeUp(ctx, art, kind, t);
        };
        draw(time);
        if (kind === "fans" || kind === "tea" || kind === "nazar") {
          drawCards.set(canvas, draw);
          observer.observe(canvas);
        }
        a.append(canvas, title);
        market.append(a);
      }
    },
    () => {
      market.textContent = "Unable to load Nevşehir artwork. Reload to retry.";
    },
  );
  const captions: Record<(typeof cities)[number], string> = {
    Miami: "Buy high",
    Tokyo: "Just five minutes",
    Istanbul: "Table for one",
    "New York": "Express slice",
    "Los Angeles": "Golden hour",
    Amsterdam: "Canal parking",
    Athens: "Greek withdrawal",
    Bangkok: "Same-day delivery",
    Paris: "Bread strike",
    London: "Going, going…",
    "Hong Kong": "Open plan",
    Shanghai: "Copy and paste",
    Moscow: "Cold surveillance",
    Sydney: "Duck!",
    "Rio de Janeiro": "Keep it up",
    Singapore: "Last leaf",
    "San Francisco": "Seed round",
    Cairo: "Pyramid scheme",
    "Ciudad de México": "Lucha libre",
  };
  cities.forEach((name) => {
    const items = [...new Set(Array.from({ length: 3 }, (_, i) => roads[name].props(name, i, -1)))];
    const url = "?city=" + encodeURIComponent(name) + "&moment=";
    card(name, items, "objects", url + "Slipstream");
    card(name + " · " + captions[name], [localScenes[name]], "encounters", url + "Street%20satire");
  });
  const labels = [
    "Premium air",
    "Forever on trial",
    "Our software",
    "Pay per revolution",
    "You own this bike",
    "Subscription not found",
    "Sprint · Pigeon race",
    "Cadence · Street musician",
    "On target · Closing time",
  ];
  [...ads, ...rareSigns, ...reactions].forEach((item, i) =>
    card(labels[i] ?? "Street satire", [item], "encounters"),
  );
}

function contactSheet(): void {
  byId("sheet").replaceChildren();
  const full = document.createElement("canvas");
  const paint = createScene(full);
  for (const name of courses) {
    const card = document.createElement("figure");
    const caption = document.createElement("figcaption");
    caption.textContent = name;
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 288;
    if (name === cinematicCity) {
      createScene(c)({ ...frame(), city: name });
    } else {
      paint({ ...frame(), city: name });
      c.getContext("2d")?.drawImage(full, 0, 0, 640, 288);
    }
    card.append(c, caption);
    byId("sheet").append(card);
  }
}

// Compare per-frame travel against a steady 7 m/s ride, excluding startup.
function ripple(): number {
  const steps = [];
  const clock = new FrameClock();
  let x = 0;
  for (let i = 0; i < 180; i++) {
    const next = clock.sample(Math.floor(i / 15) * 1.75, 0.25, 1 / 60);
    if (i >= 60) steps.push((next - x) * 60);
    x = next;
  }
  return Math.sqrt(steps.reduce((sum, speed) => sum + (speed - 7) ** 2, 0) / steps.length);
}

function inspect(): void {
  const cinematic = city.value === cinematicCity;
  byId("current-rider").textContent = cinematic
    ? "Nevşehir · Cinematic chase pose · Saved colors and race number"
    : poseName(riderPose(kit.pose));
  if (!kitSaved)
    byId("current-rider").textContent += " · Preview only. Browser storage is unavailable.";
  byId("geometry").hidden = cinematic;

  draw(frame());
  if (city.value !== cinematicCity || stage.dataset.ready === "true") measure();
}

function measure(): void {
  const ctx = stage.getContext("2d");
  if (!ctx) return;
  const w = stage.width,
    h = stage.height;
  const pixels = ctx.getImageData(0, 0, w, h).data;
  let edges = 0,
    count = 0;
  for (let y = 0; y < h; y += 4) {
    for (let x = 4; x < w; x += 4) {
      const index = (y * w + x) * 4;
      const delta = (offset: number): number =>
        (pixels[index + offset] ?? 0) - (pixels[index + offset - 16] ?? 0);
      if (Math.abs(0.213 * delta(0) + 0.715 * delta(1) + 0.072 * delta(2)) > 32) edges++;
      count++;
    }
  }
  byId("resolution").textContent = "Canvas · " + String(w) + " × " + String(h);
  byId("contrast").textContent =
    "Strong horizontal luma changes · " +
    ((100 * edges) / count).toFixed(1) +
    "% of sampled pairs (context only)";
  byId("motion").textContent = "Speed ripple at 7 m/s · " + ripple().toFixed(2) + " m/s RMS";
  byId("cost").textContent = "Run playback to measure frame timing.";
}

function playback(done: (result: string) => void): void {
  for (const control of [play, loop, city, moment, gallery]) control.disabled = true;
  const clock = new FrameClock();
  let last = 0,
    start = 0;
  const frames: number[] = [],
    draws: number[] = [];
  function tick(now: number): void {
    if (!start) start = last = now;
    const t = (now - start) / 1000;
    const dt = (now - last) / 1000;
    if (dt > 0) frames.push(dt * 1000);
    last = now;
    const x = clock.sample(Math.floor(t * 4) * 1.75, 0.25, Math.min(0.08, dt));
    const before = performance.now();
    draw(frame(t, x));
    draws.push(performance.now() - before);
    if (t < 5) requestAnimationFrame(tick);
    else {
      for (const control of [play, loop, city, moment, gallery]) control.disabled = false;
      const p95 = (a: number[]): number =>
        a.sort((a, b) => a - b)[Math.floor(0.95 * a.length)] ?? 0;
      draw(frame());
      done(
        "5 s · " +
          (frames.length / t).toFixed(1) +
          " fps · p95 frame interval " +
          p95(frames).toFixed(1) +
          " ms · p95 draw CPU " +
          p95(draws).toFixed(1) +
          " ms",
      );
    }
  }
  requestAnimationFrame(tick);
}

const form = byId("score", HTMLFormElement);
function reviews(): void {
  for (const [name, criterion] of Object.entries(rubric)) {
    const label = document.createElement("label");
    const text = document.createElement("span");
    const select = document.createElement("select");
    select.name = name;
    select.required = true;
    select.add(new Option("Rate", ""));
    for (const value of ["1", "2", "3", "4", "5"]) select.add(new Option(value, value));
    text.textContent = criterion;
    label.append(name, text, select);
    byId("rubric").append(label);
  }
  form.onchange = () => {
    const ratings = Array.from(form.querySelectorAll("select")).filter((el) => el.value);
    const first = ratings.sort((a, b) => Number(a.value) - Number(b.value))[0];
    byId("next").textContent = first ? "Review first · " + first.name : "";
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const report = {
      capturedAt: new Date().toISOString(),
      viewport: [innerWidth, innerHeight],
      city: city.value,
      scene: moment.value,
      rider: kit,
      measurements: document.querySelector("aside")?.innerText,
      review: Object.fromEntries(new FormData(form)),
    };
    downloadText(JSON.stringify(report, null, 2), "arcade-review.json", "application/json");
  };
}
addCourses(city);
const preview = new URLSearchParams(location.search);
city.value = namedCourse(preview.get("city")) ?? "Miami";
const momentName = preview.get("moment");
if (momentName && [...moment.options].some((option) => option.value === momentName))
  moment.value = momentName;
city.onchange = moment.onchange = (event) => {
  if (event.target === city) poses();
  form.reset();
  byId("next").textContent = "";
  inspect();
};
play.onclick = () =>
  playback((result) => {
    byId("cost").textContent = result;
  });
loop.onclick = () => {
  const original = moment.value;
  const scenes = ["Pack start", "Corner exit", "Roadside shadows", "Cheering section"];
  const results: string[] = [];
  function review(index: number): void {
    const scene = scenes[index];
    if (!scene) {
      moment.value = original;
      inspect();
      byId("cost").textContent = results.join("\n");
      return;
    }
    moment.value = scene;
    inspect();
    byId("cost").textContent = `Review ${index + 1} / ${scenes.length} · ${scene}`;
    playback((result) => {
      results.push(scene + " · " + result);
      review(index + 1);
    });
  }
  review(0);
};
if (location.hash === "#poses") byId("enlarge", HTMLInputElement).checked = true;
poses();
inspect();
reviews();
contactSheet();
roadsideDetails();
if (location.hash === "#nevsehir") byId("nevsehir").scrollIntoView();
if (location.hash === "#roadside") byId("roadside").scrollIntoView();

function browse(previewAlpine = false): void {
  openGallery(
    kit,
    (pose) => {
      kit = { ...loadKit(), pose };
      kitSaved = saveKit(kit);
      form.reset();
      byId("next").textContent = "";
      poses();
      inspect();
      contactSheet();
    },
    previewAlpine,
  );
}
gallery.onclick = () => browse();
if (location.hash === "#alpine") browse(true);
else if (location.hash === "#riders") browse();

if (location.hash === "#satire") byId("satire").scrollIntoView();
if (location.hash === "#cdmx") byId("cdmx").scrollIntoView({ block: "center" });
if (location.hash === "#musician") byId("musician").scrollIntoView({ block: "center" });

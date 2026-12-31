import type { RiderKit } from "../rider-kit";
import {
  alpine,
  alpineComparison,
  riderStyles,
  poses,
  poseName,
  riderPose,
  type RiderPose,
} from "../rider-poses";
import { loadPins, savePins } from "../services";
import { cyclist } from "./cyclist";
import { startAngle } from "./rider-geometry";
import "./rider-gallery.css";

function find(root: HTMLElement, selector: string): HTMLElement;
function find<T extends HTMLElement>(root: HTMLElement, selector: string, type: new () => T): T;
function find(
  root: HTMLElement,
  selector: string,
  type: new () => HTMLElement = HTMLElement,
): HTMLElement {
  const el = root.querySelector(selector);
  if (!(el instanceof type)) throw new Error("Missing rider control " + selector);
  return el;
}

function draw(canvas: HTMLCanvasElement, kit: RiderKit, angle: number): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  cyclist(
    (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(
        Math.round(x),
        Math.round(y),
        Math.max(1, Math.round(x + w) - Math.round(x)),
        Math.max(1, Math.round(y + h) - Math.round(y)),
      );
    },
    128,
    398,
    12,
    kit,
    Math.sin(angle),
    Math.cos(angle),
    angle * 3,
  );
}

function swatch(pose: RiderPose, kit: RiderKit): HTMLElement {
  const card = document.createElement("div");
  card.className = "pose-card";
  const label = poseName(pose);
  card.innerHTML = `<button type="button" class="pose-pick">
  <canvas aria-hidden="true" width="324" height="418"></canvas>
  <span></span></button><button type="button" class="pose-pin"></button>`;
  find(card, "span").textContent = label;
  const pin = find(card, ".pose-pin");
  pin.setAttribute("aria-label", "Favorite " + label);
  draw(find(card, "canvas", HTMLCanvasElement), { ...kit, pose: pose.id }, startAngle);
  return card;
}

export function openGallery(
  kit: RiderKit,
  apply: (id: number) => void,
  previewAlpine = false,
): void {
  const dialog = document.createElement("dialog");
  dialog.className = "pose-gallery";
  dialog.setAttribute("aria-labelledby", "pose-heading");
  dialog.innerHTML = `<div class="pose-tools">
  <div class="pose-top"><div><small>OPEN TRAINER / ${poses.length} RIDERS</small><h2 id="pose-heading">Rider studies</h2></div>
  <button type="button" class="icon-button" aria-label="Close rider studies">×</button></div>
  <div class="pose-controls"><select aria-label="Art style" class="button subtle"><option value="">All styles</option></select><button type="button" class="button subtle" data-pins></button>
  <button type="button" class="button subtle" data-play>Play</button>
  <label>Pedal <input type="range" min="0" max="359" value="300" /></label>
  <button type="button" class="button primary" data-use></button></div>
  <p role="status"></p></div><div class="pose-grid"></div>`;
  const grid = find(dialog, ".pose-grid");
  const status = find(dialog, "p");
  const use = find(dialog, "[data-use]", HTMLButtonElement);
  const filter = find(dialog, "[data-pins]", HTMLButtonElement);
  const play = find(dialog, "[data-play]", HTMLButtonElement);
  const dial = find(dialog, "input", HTMLInputElement);
  const styles = find(dialog, "select", HTMLSelectElement);
  for (const name of riderStyles) styles.add(new Option(name, name));
  styles.add(new Option("Compare #51", "alpine"));
  if (previewAlpine) styles.value = "alpine";
  const pins = loadPins();
  let selected = previewAlpine ? alpine.id : riderPose(kit.pose).id;
  let comparing = false;
  const cards = poses.map((pose) => {
    const el = swatch(pose, kit);
    grid.append(el);
    const pick = find(el, ".pose-pick", HTMLButtonElement);
    const pin = find(el, ".pose-pin", HTMLButtonElement);
    pick.onclick = () => {
      selected = pose.id;
      update();
    };
    pin.onclick = () => {
      if (!pins.delete(pose.id)) pins.add(pose.id);
      if (!pins.size) comparing = false;
      if (!savePins(pins))
        status.textContent = "Favorites are temporary. Browser storage is unavailable.";
      update();
      if (el.hidden) filter.focus();
      redraw();
    };
    return {
      el,
      id: pose.id,
      profile: pose.profile,
      pin,
      pick,
      canvas: find(el, "canvas", HTMLCanvasElement),
      rider: { ...kit, pose: pose.id },
    };
  });

  let showingAlpine = false;
  function update(): void {
    const showcase = styles.value === "alpine";
    if (showingAlpine !== showcase) {
      // Match keyboard focus order to the four visible comparison cards.
      for (const pose of showcase ? alpineComparison : poses) {
        const card = cards[pose.id - 1];
        if (card) grid.append(card.el);
      }
      showingAlpine = showcase;
    }
    grid.classList.toggle("comparing", comparing || showcase);
    filter.disabled = !pins.size;
    filter.textContent = comparing ? `All ${poses.length}` : `Favorites · ${pins.size}`;
    const visible = showcase
      ? new Set(alpineComparison.map((p) => p.id))
      : new Set(
          cards
            .filter((card) =>
              comparing ? pins.has(card.id) : !styles.value || card.profile === styles.value,
            )
            .map((card) => card.id),
        );
    if (!visible.has(selected)) selected = [...visible][0] ?? selected;
    use.textContent = "Use " + String(selected).padStart(2, "0");

    for (const { el, id, pin, pick } of cards) {
      el.hidden = !visible.has(id);

      pin.textContent = pins.has(id) ? "★" : "☆";
      pin.setAttribute("aria-pressed", String(pins.has(id)));
      pick.setAttribute("aria-pressed", String(id === selected));
    }
  }
  let raf = 0;
  function redraw(): void {
    const angle = (dial.valueAsNumber * Math.PI) / 180;
    const area = dialog.getBoundingClientRect();
    const top = find(dialog, ".pose-tools").getBoundingClientRect().bottom;
    for (const { el, canvas, rider } of cards) {
      const bounds = el.getBoundingClientRect();
      if (bounds.bottom > top && bounds.top < area.bottom) draw(canvas, rider, angle);
    }
  }
  function stop(): void {
    cancelAnimationFrame(raf);
    raf = 0;
    play.textContent = "Play";
  }
  play.onclick = () => {
    if (raf) {
      stop();
      return;
    }
    play.textContent = "Pause";
    const start = performance.now(),
      offset = dial.valueAsNumber;
    let last = 0;
    function tick(t: number): void {
      if (t - last >= 32) {
        dial.value = String(Math.floor((offset + Math.max(0, t - start) * 0.42) % 360));
        redraw();
        last = t;
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  };
  dial.oninput = () => {
    stop();
    redraw();
  };
  dialog.onscroll = () => {
    if (!raf) redraw();
  };
  styles.onchange = () => {
    comparing = false;
    if (styles.value === "alpine") selected = alpine.id;
    update();
    dialog.scrollTop = 0;
    redraw();
  };
  filter.onclick = () => {
    styles.value = "";
    comparing = !comparing;

    update();
    dialog.scrollTop = 0;
    redraw();
  };
  use.onclick = () => {
    apply(selected);
    dialog.close();
  };
  find(dialog, ".icon-button", HTMLButtonElement).onclick = () => dialog.close();
  const resize = new ResizeObserver(redraw);
  resize.observe(grid);
  dialog.onclose = () => {
    resize.disconnect();
    stop();
    dialog.remove();
  };
  update();
  document.body.append(dialog);
  dialog.showModal();

  if (previewAlpine) dialog.scrollTop = 0;
  else if (selected !== 1) cards[selected - 1]?.el.scrollIntoView({ block: "center" });
}

import { verge } from "./market";
import { pickupSpacing, racingLine, rivals } from "../../arcade";
import { rivalKits } from "../../rider-kit";
import type { Frame } from "../circuit-art";
import { racePack } from "../race-pack";
import { startAngle } from "../rider-geometry";
import { courseArt, type Art } from "./assets";
import { cyclist, uniform } from "./rider";
import { sky, pavement, valleyView, type ValleyView } from "./valley";

type Ctx = CanvasRenderingContext2D;
function diamonds(ctx: Ctx, view: ValleyView, frame: Frame): void {
  const next = Math.floor(frame.meters / pickupSpacing) + 1;
  for (let i = next + 2; i >= next; i--) {
    const at = i * pickupSpacing;
    const ahead = at - frame.meters;
    const { x, y, scale } = view.project(ahead, racingLine(at));
    const lift = Math.max(0, 1 - ahead / 32);
    const t = frame.still ? 0 : frame.elapsed;
    ctx.save();
    // Ease the approaching gem above the player’s helmet before collection.
    const altitude = (34 + Math.sin(4 * t) * 2) * scale + 109 * lift * (2 - lift);
    ctx.translate(x, y - altitude);
    ctx.scale(scale * (0.86 + 0.14 * Math.cos(t * 5)), scale);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#fff7ab";
    ctx.fillRect(-9, -9, 18, 18);
    ctx.fillStyle = "#ffae3c";
    ctx.fillRect(-6, -6, 13, 13);
    ctx.fillStyle = "#fff3d0";
    ctx.fillRect(-5, -5, 5, 5);
    ctx.restore();
  }
  const age = frame.pickupAge ?? -1;
  if (frame.still || age < 0 || age > 0.55) return;
  const { x, y } = view.project(0, racingLine(frame.meters));
  ctx.fillStyle = "#ffef91";
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7,
      r = 12 + age * 70;
    ctx.fillRect(x + r * Math.cos(a), y - 141 + r * Math.sin(a), 2 - age * 3, 2 - age * 3);
  }
}

function renderer(ctx: Ctx, art: Art): (frame: Frame) => void {
  let key = "";
  let pack: ReturnType<typeof rivalKits> = [];
  let kits: HTMLCanvasElement[] = [];
  return (frame) => {
    const id = JSON.stringify(frame.kit);
    if (key !== id) {
      key = id;
      pack = rivalKits(frame.kit.number);
      kits = [frame.kit, ...pack].map((kit) => uniform(art.jersey, kit));
    }
    const t = frame.still ? 0 : (frame.ambient ?? frame.elapsed);
    const view = valleyView(frame.meters, frame.still);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    sky(ctx, view, art.valley, art.roadside, t);
    pavement(ctx, view, art.road);
    verge(ctx, view, art, frame, t);
    diamonds(ctx, view, frame);
    for (const { i, ahead, lane } of racePack(frame.rivalSeconds ?? frame.elapsed, frame.meters)) {
      const kit = pack[i],
        sprite = kits[i + 1];
      if (!kit || !sprite) continue;
      const angle = startAngle + i * 2.4 + (frame.still ? 0 : frame.elapsed * (7.6 + i * 0.24));
      cyclist(
        ctx,
        view,
        kit,
        sprite,
        ahead,
        lane,
        Math.sin(angle),
        Math.cos(angle),
        frame.still ? 0 : (rivals[i] ?? 0),
      );
    }
    const player = kits[0];
    if (player)
      cyclist(
        ctx,
        view,
        frame.kit,
        player,
        0,
        racingLine(frame.meters),
        frame.phase,
        frame.pedalReach ?? 0,
        frame.still ? 0 : (frame.speedKph ?? 0),
        true,
      );
    const vignette = ctx.createRadialGradient(240, 100, 76, 240, 100, 266);
    vignette.addColorStop(0, "#30132e00");
    vignette.addColorStop(1, frame.boost ? "#ff964e50" : "#2c102c50");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, 480, 216);
    ctx.restore();
  };
}

export function createNevsehir(
  ctx: Ctx,
  onReady?: () => void,
): { draw: (frame: Frame) => void; cancel: () => void } {
  ctx.canvas.style.imageRendering = "auto";
  ctx.canvas.dataset.ready = "false";
  let latest: Frame | undefined;
  let render: ((frame: Frame) => void) | undefined;
  function message(text: string): void {
    ctx.save();
    ctx.fillStyle = "#372035";
    ctx.fillRect(0, 0, 480, 216);
    ctx.fillStyle = "#ffeacc";
    ctx.textAlign = "center";
    ctx.font = "600 10px system-ui";
    ctx.fillText(text, 240, 108);
    ctx.restore();
  }
  message("Nevşehir · Loading sunrise…");
  void courseArt().then(
    (art) => {
      if (!latest) return;
      render = renderer(ctx, art);
      render(latest);
      ctx.canvas.dataset.ready = "true";
      onReady?.();
    },
    () => {
      if (latest) message("Scenery unavailable · Select another city or try again");
    },
  );
  return {
    draw(frame) {
      latest = frame;
      render?.(frame);
    },
    cancel() {
      latest = undefined;
    },
  };
}

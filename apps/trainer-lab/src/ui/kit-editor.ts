import { poseName, riderPose } from "../rider-poses";
import { openGallery } from "./rider-gallery";
import { bibLabel, defaultKit, isKitField, kitFields, palette, type RiderKit } from "../rider-kit";
import { saveKit } from "../services";
import { startAngle } from "./rider-geometry";
import { cyclist } from "./cyclist";
import { byId } from "./dom";

function swatches(): void {
  for (const field of Object.keys(kitFields).filter(isKitField)) {
    const group = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = kitFields[field];
    const selected = document.createElement("span");
    selected.id = "kit-color-" + field;
    selected.setAttribute("aria-hidden", "true");
    legend.append(selected);
    group.append(legend);
    for (const [name, color] of Object.entries(palette(field))) {
      const input = document.createElement("input");
      input.type = "radio";
      input.name = field;
      input.value = color;
      input.title = name;
      input.setAttribute("aria-label", name);
      input.style.setProperty("--swatch", color);
      group.append(input);
    }
    byId("kit-colors").append(group);
  }
}

function preview(kit: RiderKit): void {
  for (const field of Object.keys(kitFields).filter(isKitField)) {
    const choice = Object.entries(palette(field)).find(([, color]) => color === kit[field]);
    byId("kit-color-" + field).textContent = choice?.[0] ?? "";
  }
  const canvas = byId("kit-preview", HTMLCanvasElement);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  cyclist(
    (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
    },
    90,
    261,
    8,
    kit,
    Math.sin(startAngle),
    Math.cos(startAngle),
  );
}

export function mountKitEditor(initial: RiderKit, apply: (kit: RiderKit) => void): void {
  const editor = byId("kit-editor", HTMLDialogElement);
  const form = byId("kit-form", HTMLFormElement);
  const bib = byId("kit-number", HTMLInputElement);
  const opener = byId("edit-kit");
  let saved = initial;
  let draft = { ...saved };
  swatches();
  function label(): void {
    byId("rider-bib").textContent = "#" + bibLabel(saved);
    opener.textContent = "Edit rider · #" + bibLabel(saved);
    byId("street").setAttribute(
      "aria-label",
      `Cycling circuit. Your rider wears number ${bibLabel(saved)} and has a lime ring underneath.`,
    );
  }
  function show(kit: RiderKit): void {
    draft = { ...kit };
    bib.value = String(kit.number);
    form.querySelectorAll<HTMLInputElement>('input[type="radio"]').forEach((input) => {
      input.checked = isKitField(input.name) && draft[input.name] === input.value;
    });
    byId("kit-poses").textContent = `Change pose\n${poseName(riderPose(draft.pose))}`;
    preview(draft);
  }
  byId("kit-poses").onclick = () => openGallery(draft, (pose) => show({ ...draft, pose }));
  label();
  opener.onclick = () => {
    show(saved);
    editor.showModal();
  };
  byId("kit-reset").onclick = () => show(defaultKit);
  byId("kit-cancel").onclick = () => editor.close();
  form.oninput = ({ target }) => {
    if (!(target instanceof HTMLInputElement)) return;
    if (target === bib && bib.validity.valid) draft.number = bib.valueAsNumber;
    if (isKitField(target.name)) draft[target.name] = target.value;
    preview(draft);
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    saved = { ...draft, number: bib.valueAsNumber };
    byId("kit-warning").hidden = saveKit(saved);
    label();
    apply(saved);
    editor.close();
  };
}

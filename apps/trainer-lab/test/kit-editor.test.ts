// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { defaultKit } from "../src/rider-kit";
import { byId } from "../src/ui/dom";
import { mountKitEditor } from "../src/ui/kit-editor";

it("names the selected pose and colors, including after resetting the kit", () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  const dialog = byId("kit-editor", HTMLDialogElement);
  dialog.showModal = vi.fn();
  byId("kit-preview", HTMLCanvasElement).getContext = vi.fn(() => null);
  mountKitEditor({ ...defaultKit, pose: 51 }, vi.fn());
  byId("edit-kit").click();
  expect(byId("kit-poses").textContent).toContain("Alpine Glow");
  expect(byId("kit-color-jersey").textContent).toBe("Lime");
  expect(byId("kit-color-skin").textContent).toBe("Tone 3");
  dialog.querySelector<HTMLInputElement>("input[name=jersey][title=Cobalt]")?.click();
  expect(byId("kit-color-jersey").textContent).toBe("Cobalt");
  byId("kit-reset").click();
  expect(byId("kit-poses").textContent).toContain("Pursuit Anime");
  expect(byId("kit-color-jersey").textContent).toBe("Lime");
});

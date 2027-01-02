// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { createSession } from "../src/sessions";
import { byId } from "../src/ui/dom";
import { mountSessions } from "../src/ui/sessions";

beforeEach(() => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
});

it("distinguishes example, saved FTP and manual references while preserving invalid edits", () => {
  let workout = createSession("two-two");
  const sessions = mountSessions((next) => {
    workout = next;
    refresh();
  }, refresh);
  function refresh(): void {
    sessions.update(workout, true, true, undefined, 215);
  }
  refresh();
  const reference = byId("session-power", HTMLInputElement);
  const hint = byId("session-hint");
  expect(hint.textContent).toBe("Example only. Enter your FTP or adjust by feel · 110 W peak");

  byId("session-ftp").click();
  expect(reference.value).toBe("215");
  expect(hint.textContent).toBe("Using your FTP · 237 W peak");

  reference.value = "601";
  reference.dispatchEvent(new Event("input"));
  expect(reference.value).toBe("601");
  expect(sessions.valid()).toBe(false);
  expect(hint.textContent).toBe("Enter 25–600 W to update the preview.");

  reference.value = "180";
  reference.dispatchEvent(new Event("input"));
  expect(sessions.valid()).toBe(true);
  expect(hint.textContent).toBe("Session reference only · 198 W peak");
});

it("marks the peak as limited when the trainer clips the hard intervals", () => {
  const sessions = mountSessions(vi.fn(), vi.fn());
  const workout = createSession("two-two", 200);
  const range = { minimum: 0, maximum: 205, increment: 5 };
  sessions.update(workout, true, true, range, 200);
  expect(byId("session-hint").textContent).toBe("Using your FTP · 205 W peak (limited)");
  expect(byId("session-steps").querySelector("li:nth-child(2) strong")?.textContent).toBe("205 W");
  sessions.update(workout, true, true, undefined, 200);
  expect(byId("session-hint").textContent).toBe("Using your FTP · 220 W peak");
});

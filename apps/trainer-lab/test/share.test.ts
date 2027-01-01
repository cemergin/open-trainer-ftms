// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { mountShare } from "../src/ui/share";
import { byId } from "../src/ui/dom";

it("shares only the canonical link, respects cancellation and offers copying after failure", async () => {
  document.documentElement.innerHTML = readFileSync("index.html", "utf8");
  const url = "https://cemergin.github.io/open-trainer-ftms/";
  const share = vi
    .fn()
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new DOMException("Cancelled", "AbortError"))
    .mockRejectedValueOnce(new DOMException("Denied", "NotAllowedError"));
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { share, clipboard: { writeText } });
  try {
    const dialog = byId("share-dialog", HTMLDialogElement);
    const showModal = vi.fn();
    dialog.showModal = showModal;
    mountShare();
    const button = byId("share-app");
    button.click();
    expect(share).toHaveBeenCalledWith({ title: "Open Trainer", url });
    button.click();
    button.click();
    await vi.waitFor(() => expect(showModal).toHaveBeenCalledTimes(1));
    byId("copy-link").click();
    await vi.waitFor(() => expect(byId("share-status").textContent).toBe("Link copied."));
    expect(writeText).toHaveBeenCalledWith(url);
  } finally {
    vi.unstubAllGlobals();
  }
});

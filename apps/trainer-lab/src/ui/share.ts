import { copyText, shareLink } from "../services";
import { byId, text } from "./dom";

export function mountShare(): void {
  // Use the published URL, even from localhost or a ride with query parameters.
  const url = byId("public-site", HTMLLinkElement).href;
  const dialog = byId("share-dialog", HTMLDialogElement);
  const link = byId("share-url", HTMLInputElement);
  link.value = url;
  byId("share-app").onclick = () => void openShare();
  byId("copy-link").onclick = () => void copyLink();

  async function openShare(): Promise<void> {
    if (await shareLink(url)) return;
    text("share-status", "");
    dialog.showModal();
  }

  async function copyLink(): Promise<void> {
    try {
      await copyText(url);
      text("share-status", "Link copied.");
    } catch {
      link.focus();
      link.select();
      text("share-status", "Use your device’s Copy command.");
    }
  }
}

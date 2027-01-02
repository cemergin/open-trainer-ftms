import { ftpResult } from "../ftp-test";
import type { RideRecord } from "../ride";
import { byId } from "./dom";

export function showTestResult(id: string, record?: RideRecord): void {
  const result = record && ftpResult(record);
  const panel = byId(id);
  panel.replaceChildren();
  panel.hidden = !result;
  if (!result) return;
  if ("reason" in result) {
    panel.textContent = "No FTP estimate · " + result.reason;
    return;
  }
  const title = document.createElement("strong");
  title.textContent = `Estimated FTP ${result.estimate} W`;
  const review = document.createElement("button");
  review.className = "text-button";
  review.type = "button";
  review.textContent = "Review in Rider settings";
  review.onclick = () => {
    const settings = byId("rider-settings", HTMLDetailsElement);
    const ftp = byId("rider-ftp", HTMLInputElement);
    settings.open = true;
    ftp.value = String(result.estimate);
    ftp.dispatchEvent(new Event("input"));
    settings.scrollIntoView({ block: "center" });
    ftp.focus({ preventScroll: true });
  };
  panel.append(title, ` · 95% of ${result.average} W over 20 min. Saved FTP unchanged. `, review);
}

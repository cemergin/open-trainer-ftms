import { copyText } from "./services";
import { byId, text } from "./ui/dom";

const button = byId("copy-invite", HTMLButtonElement);
const invite = byId("invite", HTMLTextAreaElement);
button.hidden = false;
button.addEventListener("click", () => void copyInvite());

async function copyInvite(): Promise<void> {
  try {
    await copyText(invite.value);
    text("copy-result", "Invite copied.");
  } catch {
    invite.focus();
    invite.select();
    text("copy-result", "Use your device’s Copy command.");
  }
}

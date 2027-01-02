// Native speech can bypass Chromium’s audio mute flag on desktop.
export async function captureCoaching(page) {
  await page.addInitScript(() => {
    globalThis.spoken = [];
    Object.defineProperty(globalThis, "speechSynthesis", {
      value: {
        speak: (utterance) => globalThis.spoken.push(utterance.text),
        cancel: () => {},
      },
    });
  });
}

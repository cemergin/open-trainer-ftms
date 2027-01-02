import { defineConfig } from "@playwright/test";

const base = process.env.OPENTRAINER_DOMAIN === "opentrainer.me" ? "/" : "/open-trainer-ftms/";
const baseURL = "http://127.0.0.1:4197" + base;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    launchOptions: { args: ["--mute-audio"] },
    viewport: { width: 1366, height: 768 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `vite preview apps/trainer-lab --base ${base} --port 4197 --strictPort`,
    url: baseURL,
  },
});

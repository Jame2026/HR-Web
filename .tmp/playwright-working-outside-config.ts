import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: ["working-outside-detail.spec.ts", "working-outside-page-view.spec.ts", "create-mission-form.spec.ts", "mobile-home.spec.ts"],
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:3010",
    browserName: "chromium",
    channel: "msedge",
    headless: true,
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: "npm --prefix ../frontend run dev -- --host 127.0.0.1 --port 3010",
    url: "http://127.0.0.1:3010",
    reuseExistingServer: true,
    timeout: 180_000,
  },
});

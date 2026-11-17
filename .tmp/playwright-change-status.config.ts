import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "change-status-leadership-visual.spec.ts",
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:3008",
    browserName: "chromium",
    channel: "msedge",
    headless: true,
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: "npm --prefix ../frontend run dev -- --host 127.0.0.1 --port 3008",
    url: "http://127.0.0.1:3008",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "change-status-level.spec.ts",
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:3012",
    browserName: "chromium",
    channel: "msedge",
    headless: true,
    viewport: { width: 1600, height: 900 },
  },
  webServer: {
    command: "npm --prefix ../frontend run dev -- --host 127.0.0.1 --port 3012",
    url: "http://127.0.0.1:3012",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});

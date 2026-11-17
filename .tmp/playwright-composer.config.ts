import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "announcement-composer-visual.spec.ts",
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:3004",
    browserName: "chromium",
    channel: "msedge",
    headless: true,
    viewport: { width: 1000, height: 950 },
  },
  webServer: {
    command: "npm --prefix ../frontend run dev -- --host 127.0.0.1 --port 3004",
    url: "http://127.0.0.1:3004",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

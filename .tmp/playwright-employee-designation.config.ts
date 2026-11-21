import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "employee-designation.spec.ts",
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:3011",
    browserName: "chromium",
    channel: "msedge",
    headless: true,
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: "npm --prefix ../frontend run dev -- --host 127.0.0.1 --port 3011",
    url: "http://127.0.0.1:3011",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});

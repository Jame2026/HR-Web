import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "change-status-import-ui.spec.ts",
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:3000",
    browserName: "chromium",
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 900 },
  },
});

import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

/**
 * Live (unmocked) end-to-end check for the leave module against a running
 * stack: web on :3000, API on :4000. Credentials come from the environment
 * (HRM_E2E_USER / HRM_E2E_PASS) and are never stored in the repo.
 */
export default defineConfig({
  testDir: '.',
  testMatch: 'leave-overlap.e2e.spec.ts',
  outputDir: '../../test-results/leave-e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    channel: 'chrome',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
    actionTimeout: 20_000,
  },
  webServer: {
    command: 'npm --prefix frontend run dev -- --host 127.0.0.1 --port 3000 --strictPort',
    cwd: root,
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});

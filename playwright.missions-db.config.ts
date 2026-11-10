import { defineConfig } from '@playwright/test';
import base from './playwright.db.config';

export default defineConfig({
  ...base,
  testMatch: '**/missions-database-backed.spec.ts',
  globalSetup: './tests/frontend/missions-db.global-setup.mjs',
  use: { ...base.use, actionTimeout: 20_000 },
  expect: { timeout: 15_000 },
  projects: [
    { name: 'mission-desktop-db', use: { viewport: { width: 1440, height: 1000 } } },
    { name: 'mission-mobile-db', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});

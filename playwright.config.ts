import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against the static export in out/ (npm run build first).
export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:4321',
    trace: 'retain-on-failure',
    // CHROME_PATH lets the suite run against an installed Chrome instead of Playwright's download.
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: { command: 'python3 -m http.server 4321 --directory out', url: 'http://localhost:4321', reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {} }, testMatch: /mobile\.spec\.ts/ },
  ],
});

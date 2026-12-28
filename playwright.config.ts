import { defineConfig } from '@playwright/test';

const chromeExecutablePath =
  process.env.PLAYWRIGHT_CHROME_EXECUTABLE ??
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const appPort = Number(process.env.PLAYWRIGHT_APP_PORT ?? 3200);
const fixturePort = Number(process.env.PLAYWRIGHT_FIXTURE_PORT ?? 4100);

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  timeout: 90_000,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${appPort}`,
    browserName: 'chromium',
    headless: true,
    launchOptions: { executablePath: chromeExecutablePath },
    screenshot: 'off',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node ./tests/browser/fixture-runtime.mjs',
    url: `http://127.0.0.1:${appPort}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { FIXTURE_API_PORT: String(fixturePort), FIXTURE_APP_PORT: String(appPort) },
  },
});

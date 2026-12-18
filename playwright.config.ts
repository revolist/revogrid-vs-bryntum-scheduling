import { defineConfig, devices } from '@playwright/test';

const benchmarkUrl =
  'http://127.0.0.1:4173/revogrid-vs-bryntum-scheduling/';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: benchmarkUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: process.env.BROWSER_EXECUTABLE
      ? { executablePath: process.env.BROWSER_EXECUTABLE }
      : undefined,
    timezoneId: 'UTC',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: process.env.SCHEDULER_TEST_PREVIEW
      ? 'vite preview --host 127.0.0.1 --port 4173 --strictPort'
      : 'vite --host 127.0.0.1 --port 4173 --strictPort',
    url: benchmarkUrl,
    reuseExistingServer: !process.env.CI,
  },
});

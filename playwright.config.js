const { defineConfig, devices } = require('@playwright/test');

// End-to-end tests drive the real app: the Express server (port 3001) against
// the local Postgres, and the Vite client (port 5173). Servers that are already
// running are reused. Postgres must be up and initialised first (see RUNNING_LOCALLY.md).
module.exports = defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm --prefix server run start',
      // db-health answers 503 until Postgres is reachable, so the run fails fast
      // with a clear startup timeout instead of mid-test.
      url: 'http://localhost:3001/api/db-health',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: 'npm --prefix client run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});

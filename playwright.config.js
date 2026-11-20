const { defineConfig, devices } = require('@playwright/test');

// End-to-end tests drive the real app on their own ports and their own
// database, so a run never touches the dev servers or your real data:
//   server  http://localhost:3101  (DB_NAME=concordance_test, E2E_AUTH=1)
//   client  http://localhost:5273  (proxying /api and /auth to 3101)
// Postgres must be up, with concordance_test created and initialised
// (see docs/running-locally.md).
const SERVER_PORT = 3101;
const CLIENT_PORT = 5273;
const SERVER_URL = `http://localhost:${SERVER_PORT}`;
const CLIENT_URL = `http://localhost:${CLIENT_PORT}`;

process.env.E2E_SERVER_URL = SERVER_URL;

module.exports = defineConfig({
  testDir: './e2e',
  globalSetup: require.resolve('./e2e/global-setup'),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: CLIENT_URL,
    // Signed in once by global-setup through the test-only login route.
    storageState: 'e2e/.auth/state.json',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm --prefix server run start',
      env: {
        PORT: String(SERVER_PORT),
        DB_NAME: 'concordance_test',
        E2E_AUTH: '1',
        CLIENT_URL,
        SERVER_URL,
      },
      // db-health answers 503 until Postgres is reachable, so the run fails fast
      // with a clear startup timeout instead of mid-test.
      url: `${SERVER_URL}/api/db-health`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm --prefix client run dev -- --port ${CLIENT_PORT} --strictPort`,
      env: { VITE_API_TARGET: SERVER_URL },
      url: CLIENT_URL,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});

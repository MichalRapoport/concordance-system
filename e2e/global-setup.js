const { request } = require('@playwright/test');

// Signs in once through the test-only route and saves the session cookie,
// which every test then reuses (playwright.config.js -> use.storageState).
module.exports = async function globalSetup() {
  const context = await request.newContext({ baseURL: process.env.E2E_SERVER_URL });
  const response = await context.post('/auth/test-login');
  if (!response.ok()) {
    throw new Error(
      `Test login failed (${response.status()}). Is the server running with E2E_AUTH=1?`
    );
  }
  await context.storageState({ path: 'e2e/.auth/state.json' });
  await context.dispose();
};

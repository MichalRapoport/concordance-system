// Word-group actions in the browser: renaming (which once called an
// undefined axios), and deleting behind a confirm dialog with a pop-up result.

const { test, expect } = require('@playwright/test');

const API = `${process.env.E2E_SERVER_URL || 'http://localhost:3101'}/api`;
const PREFIX = 'e2e-groups-';
const runTag = Date.now().toString(36);

async function removeTestGroups(request) {
  const groups = (await (await request.get(`${API}/groups`)).json()).groups ?? [];
  await Promise.all(
    groups
      .filter((group) => group.group_name.startsWith(PREFIX))
      .map((group) => request.delete(`${API}/groups/${group.id}`))
  );
}

test.beforeEach(async ({ request }) => removeTestGroups(request));
test.afterAll(async ({ request }) => removeTestGroups(request));

test('rename a group, then delete it after confirming', async ({ page, request }) => {
  const original = `${PREFIX}${runTag}`;
  const renamed = `${PREFIX}${runTag}-renamed`;
  await request.post(`${API}/groups`, { data: { group_name: original } });

  await page.goto('/');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Word groups', exact: true }).click();

  const row = page.locator('.pick-row', { hasText: original });
  await row.getByRole('button', { name: 'Rename group' }).click();
  const nameInput = page.getByPlaceholder('Group name…');
  await nameInput.fill(renamed);
  await nameInput.press('Enter');
  const renamedRow = page.locator('.pick-row', { hasText: renamed });
  await expect(renamedRow).toBeVisible();

  // Cancel keeps it; confirming deletes it and says so.
  await renamedRow.getByRole('button', { name: 'Delete group' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(renamedRow).toBeVisible();

  await renamedRow.getByRole('button', { name: 'Delete group' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete group' }).click();
  await expect(page.getByText('Group deleted')).toBeVisible();
  await expect(renamedRow).toHaveCount(0);
});

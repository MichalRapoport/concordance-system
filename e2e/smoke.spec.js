// End-to-end smoke test (M13): load lyrics -> index -> KWIC -> group -> export XML -> re-import.
//
// Data safety: the run uses its own database (concordance_test, see
// playwright.config.js). Importing a backup replaces that whole database; the
// file this test imports is the full export it took a moment earlier, so it
// ends as it started. The test's own text and group are deleted at the end.

const path = require('path');
const fs = require('fs');
const { test, expect } = require('@playwright/test');

const API = `${process.env.E2E_SERVER_URL || 'http://localhost:3101'}/api`;
const LYRICS_FILE = 'smoke-lyrics.txt';
const LYRICS = path.join(__dirname, 'fixtures', LYRICS_FILE);
const WORD = 'zorblaxquint';

const runTag = Date.now().toString(36);
const TITLE = `Smoke song ${runTag}`;
const GROUP_PREFIX = 'e2e-smoke-';
const GROUP = `${GROUP_PREFIX}${runTag}`;

function sidebar(page) {
  return page.getByRole('navigation', { name: 'Sections' });
}

async function openSection(page, label) {
  const link = sidebar(page).getByRole('button', { name: label, exact: true });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
}

test.describe.configure({ mode: 'serial' });

// Removes this test's texts and groups, including ones a failed earlier run
// left behind, which would otherwise change the counts the test checks.
async function removeTestData(request) {
  const [groupsResponse, docsResponse] = await Promise.all([
    request.get(`${API}/groups`),
    request.get(`${API}/documents/search`),
  ]);
  const groups = (await groupsResponse.json()).groups ?? [];
  const docs = (await docsResponse.json()).documents ?? [];
  await Promise.all([
    ...groups
      .filter((group) => group.group_name.startsWith(GROUP_PREFIX))
      .map((group) => request.delete(`${API}/groups/${group.id}`)),
    ...docs
      .filter((doc) => doc.file_name === LYRICS_FILE)
      .map((doc) => request.delete(`${API}/documents/${doc.id}`)),
  ]);
}

test.beforeAll(async ({ request }) => removeTestData(request));
test.afterAll(async ({ request }) => removeTestData(request));

test('every section opens from the sidebar', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.locator('.app-brand')).toContainText('Concordance');

  // Read the labels from the sidebar itself, so a new section is covered too.
  const labels = await sidebar(page).getByRole('button').allInnerTexts();
  expect(labels.length).toBeGreaterThan(0);
  for (const label of labels) {
    await openSection(page, label.trim());
  }
  expect(pageErrors).toEqual([]);
});

test('load -> index -> KWIC -> group -> export XML -> re-import', async ({ page }, testInfo) => {
  await page.goto('/');

  // 1. Load lyrics.
  await openSection(page, 'Add text');
  await page.locator('input[type="file"]').setInputFiles(LYRICS);
  // Reading the file fills Title from its name; wait for that before replacing it.
  const titleInput = page.getByLabel('Title');
  await expect(titleInput).not.toHaveValue('');
  await titleInput.fill(TITLE);
  await expect(titleInput).toHaveValue(TITLE);
  await page.getByRole('button', { name: 'Enter into the index' }).click();
  await expect(page.getByText('Every word is now searchable.')).toBeVisible();
  await expect(page.getByText(`Saved at: storage/documents/${LYRICS_FILE}`)).toBeVisible();

  // 2. Index: the new word is in the word list, with its positional index.
  await openSection(page, 'Word index');
  await page.getByPlaceholder('Filter by prefix…').fill(WORD.slice(0, 5));
  await page.getByRole('cell', { name: WORD, exact: true }).click();
  await expect(page.getByText(/2 occurrences across all documents/)).toBeVisible();

  // 3. KWIC: the occurrence shown in context, with the text it comes from.
  await page.getByText('In context', { exact: true }).click();
  await expect(page.getByText(TITLE)).toBeVisible();
  await expect(page.getByText('Lines around')).toBeVisible();
  await expect(page.locator('[data-target-line]')).toContainText(WORD);

  // 3b. Full text: the original file opens on the word's line, with its own
  // capitals and punctuation.
  await page.getByRole('button', { name: 'Open full text' }).click();
  const fullText = page.getByRole('dialog');
  await expect(fullText.getByText(`storage/documents/${LYRICS_FILE}`)).toBeVisible();
  await expect(fullText.getByText(/is on page 1, line 2/)).toBeVisible();
  await expect(fullText.locator('.fulltext-hit').first()).toHaveText(WORD);
  await expect(fullText.locator('[data-fulltext-target]')).toContainText('The zorblaxquint is humming soft and low');
  await page.keyboard.press('Escape');
  await expect(fullText).toBeHidden();

  // 4. Group: a new group holding the word.
  await openSection(page, 'Word groups');
  await page.getByRole('button', { name: 'New group' }).click();
  await page.getByPlaceholder('Group name…').fill(GROUP);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('No words yet — add some below.')).toBeVisible();
  await page.getByPlaceholder('Type to search words…').fill(WORD.slice(0, 5));
  await page.getByText(WORD, { exact: true }).click();
  await expect(page.locator('.mantine-Badge-root', { hasText: WORD })).toBeVisible();

  // 5. Export XML.
  await openSection(page, 'Backup');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download XML backup' }).click();
  const download = await downloadPromise;
  const backupPath = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(backupPath);
  const backupXml = fs.readFileSync(backupPath, 'utf8');
  expect(backupXml).toContain(TITLE);
  expect(backupXml).toContain(GROUP);

  // 6. Re-import the backup just taken.
  await page.locator('input[type="file"]').setInputFiles(backupPath);
  await page.getByRole('button', { name: 'Replace all data' }).click();
  await expect(page.locator('.xb-result').getByText('Database restored')).toBeVisible();
  await expect(page.locator('.mantine-Notification-title', { hasText: 'Database restored' })).toBeVisible();

  // The text and the group survived the round trip.
  await openSection(page, 'Word index');
  await page.getByPlaceholder('Filter by prefix…').fill(WORD.slice(0, 5));
  await expect(page.getByRole('cell', { name: WORD, exact: true })).toBeVisible();

  await openSection(page, 'Word groups');
  await page.getByText(GROUP, { exact: true }).click();
  await expect(page.locator('.mantine-Badge-root', { hasText: WORD })).toBeVisible();
});

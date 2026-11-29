import { expect, test } from '@playwright/test';

test('autosaves a draft and reloads its revision', async ({page}) => {
  await page.goto('/#studio');
  const draft = page.locator('[data-output=draft]');
  await expect(draft).toBeEnabled();
  const saved = page.waitForResponse(r => r.url().endsWith('/output/draft') && r.request().method() === 'PUT');
  await draft.fill('I review my notes before I start work.');
  expect((await saved).ok()).toBe(true);
  await page.locator('[data-output=save-revision]').click();
  await expect(page.locator('[data-output=revision-text]')).toContainText('I review my notes');
  await page.reload();
  await expect(draft).toHaveValue('I review my notes before I start work.');
  await expect(page.locator('[data-output=revision-text]')).toContainText('I review my notes');
});

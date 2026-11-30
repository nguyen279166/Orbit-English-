import { expect, test } from '@playwright/test';

test('opens a YouTube embed, imports subtitles and persists a source card', async ({page}) => {
  // Verify the embed URL without depending on YouTube availability in CI.
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({body:'Player test stub'}));
  await page.goto('/#video');
  const field = (name: string) => page.locator(`[data-video="${name}"]`);
  await field('url').fill('https://youtu.be/M7lc1UVf-VE');
  await field('link-form').getByRole('button').click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /youtube-nocookie.com\/embed\/M7lc1UVf-VE\?/);
  await field('file').setInputFiles({name:'lesson.srt', mimeType:'application/x-subrip', buffer:Buffer.from('1\n00:00:02,000 --> 00:00:05,000\nLet us carry on with the discussion.\n')});
  await expect(field('rows')).toContainText('Let us carry on with the discussion.');
  await field('rows').locator('[data-action=capture]').click();
  await field('term').fill('carry on');
  await expect(field('meaning')).toHaveValue('tiếp tục');
  await expect(field('phonetic')).toHaveValue('/ˈkæri ɒn/');
  await expect(field('example')).toHaveValue('We can carry on after a short break.');
  const saved = page.waitForResponse(r => r.url().endsWith('/video/cards') && r.request().method() === 'POST');
  await field('save').click();
  expect((await saved).status()).toBe(201);
  await page.goto('/#review');
  await expect(page.locator('[data-study=review-term]')).toHaveText('carry on');
  await page.locator('[data-study=reveal-card]').click();
  await expect(page.getByText('/ˈkæri ɒn/', {exact:true})).toBeVisible();
  await expect(page.getByText('We can carry on after a short break.', {exact:true})).toBeVisible();
  await expect(page.getByRole('link', {name:/video nguồn/})).toHaveAttribute('href','https://www.youtube.com/watch?v=M7lc1UVf-VE');
  await page.locator('[data-study=archive-card]').click();
  await expect(page.locator('[data-study=review-term]')).toHaveCount(0);
  await page.reload();
  await page.locator('[data-study=toggle-archive]').click();
  await page.getByRole('button',{name:'Khôi phục sớm: carry on'}).click();
  await expect(page.locator('[data-study=review-term]')).toHaveText('carry on');
  await page.locator('[data-study=reveal-card]').click();
  await page.locator('[data-grade=good]').click();
  await expect(page.locator('[data-study=review-status]')).toContainText('Đã ghi lượt ôn');
});

test('the real workspace has no horizontal overflow at mobile width', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  for (const view of ['home','deck','library','studio','video','log']) {
    await page.goto(`/#${view}`);
    await page.locator('main h1, main h2').first().waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});

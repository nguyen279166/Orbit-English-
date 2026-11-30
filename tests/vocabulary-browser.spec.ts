import { expect, test } from '@playwright/test';

test('saves a phrase from a lesson, reviews it, and sees the activity', async ({page}) => {
  await page.goto('/#library');
  await page.locator('[data-lesson-slug="small-habits"]').click();
  await page.locator('[data-study=toggle-transcript]').click();
  const transcript = page.locator('[data-study=transcript]');
  await expect(transcript).toBeVisible();
  await transcript.evaluate(node => {
    const text = node.firstChild!;
    const start = text.textContent!.indexOf('carry on');
    const range = document.createRange();
    range.setStart(text,start);
    range.setEnd(text,start+'carry on'.length);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    node.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));
  });
  await page.locator('[data-study=use-selection]').click();
  await expect(page.locator('[data-study=card-term]')).toHaveValue('carry on');
  await expect(page.locator('[data-study=card-sentence]')).toHaveValue(/carry on for longer/);
  await page.locator('[data-study=card-meaning]').fill('tiếp tục');
  const creation = page.waitForResponse(r => r.url().endsWith('/api/v1/cards') && r.request().method() === 'POST');
  await page.locator('[data-study=save-card]').click();
  expect((await creation).status()).toBe(201);
  await page.locator('[data-nav=review]').click();
  await page.locator('[data-study=reveal-card]').click();
  const reviewedBefore = (await (await page.request.get('/api/v1/cards/activity')).json()).reviewed as number;
  await expect(page.getByText('tiếp tục',{exact:true})).toBeVisible();
  const review = page.waitForResponse(r => /\/cards\/[^/]+\/reviews$/.test(r.url()) && r.request().method() === 'POST');
  await page.locator('[data-grade=good]').click();
  expect((await review).status()).toBe(200);
  await page.locator('[data-nav=log]').click();
  await expect(page.locator('#review-activity')).toContainText(`${reviewedBefore + 1} lượt ôn thẻ`);
  await page.reload();
  await expect(page.locator('#review-activity')).toContainText(`${reviewedBefore + 1} lượt ôn thẻ`);
});

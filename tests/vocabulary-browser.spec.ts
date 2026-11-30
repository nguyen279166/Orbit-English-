import { expect, test } from '@playwright/test';

test('saves a phrase from a lesson, reviews it, and sees the activity', async ({page}) => {
  await page.route('**/api/v1/speech', route => route.fulfill({status:503,json:{error:'SPEECH_UNAVAILABLE'}}));
  await page.goto('/#library');
  await page.locator('[data-lesson-slug="small-habits"]').click();
  const transcript = page.locator('[data-study=transcript-line]').filter({hasText:'carry on'});
  await expect(transcript).toBeVisible();
  await transcript.evaluate(node => {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let text = walker.nextNode();
    while (text && !text.textContent?.includes('carry on')) text = walker.nextNode();
    if (!text) throw new Error('Transcript phrase not found');
    const start = text.textContent!.indexOf('carry on');
    const range = document.createRange();
    range.setStart(text,start);
    range.setEnd(text,start+'carry on'.length);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    node.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
  });
  await expect(page.locator('#capture-phrase')).toHaveValue('carry on');
  await page.locator('#capture-meaning').fill('tiếp tục');
  const creation = page.waitForResponse(r => r.url().endsWith('/api/v1/cards') && r.request().method() === 'POST');
  await page.getByRole('button',{name:'Lưu thẻ ghi nhớ'}).click();
  expect((await creation).status()).toBe(201);
  await page.locator('[data-nav=review]:visible').click();
  await page.locator('[data-study=reveal-card]').click();
  const reviewedBefore = (await (await page.request.get('/api/v1/cards/activity')).json()).reviewed as number;
  await expect(page.getByText('tiếp tục',{exact:true})).toBeVisible();
  const review = page.waitForResponse(r => /\/cards\/[^/]+\/reviews$/.test(r.url()) && r.request().method() === 'POST');
  await page.locator('[data-grade=good]').click();
  expect((await review).status()).toBe(200);
  await page.locator('[data-nav=log]:visible').click();
  await expect(page.locator('#review-activity')).toContainText(`${reviewedBefore + 1} lượt ôn thẻ`);
  await page.reload();
  await expect(page.locator('#review-activity')).toContainText(`${reviewedBefore + 1} lượt ôn thẻ`);
});

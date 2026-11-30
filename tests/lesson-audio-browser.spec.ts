import { expect, test } from '@playwright/test';

test('the pilot keeps browser playback available for missing or broken samples', async ({page}) => {
  await page.route('**/lesson-audio/*.wav', route => {
    if (route.request().url().includes('quiet-code-review')) return route.fulfill({status:404});
    return route.fulfill({contentType:'audio/wav',body:route.request().method() === 'HEAD' ? '' : 'not a WAV'});
  });
  await page.goto('/#library');
  await page.locator('[data-lesson-slug="small-habits"]').click();
  const sample = page.locator('audio[src*="lesson-audio"]');
  await expect(sample).toBeVisible();
  await sample.evaluate((audio: HTMLAudioElement) => audio.play().catch(() => {}));
  await expect(page.getByText(/Không phát được mẫu Kokoro/)).toBeVisible();
  await expect(page.getByRole('button',{name:'Phát bài nghe'})).toBeEnabled();
  const missing = page.waitForResponse(r => r.url().includes('/lesson-audio/quiet-code-review-') && r.status() === 404);
  await page.locator('[data-lesson-slug="quiet-code-review"]').click();
  await missing;
  await expect(sample).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Phát bài nghe'})).toBeEnabled();
});

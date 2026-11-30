import { expect, test } from '@playwright/test';

test('an open empty review queue reloads at the recall deadline with the answer hidden', async ({page}) => {
  const now = new Date('2026-12-05T10:00:00.000Z');
  const recallAt = new Date(now.getTime() + 60_000).toISOString();
  const card = {
    id:'7dae2a77-fa9d-45a2-84e8-a9d37fa23335',term:'double-check',meaning:'kiểm tra lại',
    sentence:'',phonetic:null,exampleEn:'I’ll double-check the address before I leave.',
    lessonSlug:null,videoId:null,sourceUrl:null,version:1,recallAt,dueAt:recallAt,
  };
  await page.clock.install({time:now});
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await page.route('**/api/v1/cards/due', async route => {
    const remaining = Date.parse(recallAt) - await page.evaluate(() => Date.now());
    await route.fulfill({json:remaining > 0
      ? {cards:[],dueCount:0,nextRecallAt:recallAt,nextRecallInMs:remaining}
      : {cards:[card],dueCount:1,nextRecallAt:null,nextRecallInMs:null}});
  });
  await page.goto('/#review');
  await expect(page.locator('[data-study=next-recall] time')).toHaveAttribute('datetime',recallAt);
  await page.clock.fastForward(58_999);
  await expect(page.locator('[data-study=review-term]')).toHaveCount(0);
  await page.clock.fastForward(1);
  await expect(page.locator('[data-study=review-term]')).toHaveText(card.term);
  await expect(page.locator('[data-study=returned-recall]')).toBeVisible();
  await expect(page.locator('[data-study=review-answer]')).toBeHidden();
  await page.locator('[data-study=reveal-card]').click();
  await expect(page.getByText(card.meaning,{exact:true})).toBeVisible();
});

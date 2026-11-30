import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const termField = (page: Page) => page.getByLabel(/từ hoặc cụm từ/i);
const meaningField = (page: Page) => page.getByLabel(/nghĩa tiếng việt/i);
const saveCard = async (page: Page) => {
  const saved = page.waitForResponse(r => r.url().endsWith('/cards/capture') && r.request().method() === 'POST');
  await page.getByRole('button', {name:/lưu thẻ/i}).click();
  expect((await saved).status()).toBe(201);
};

test('old video bookmark opens capture; saves without a source and restores the card after reload', async ({page}) => {
  await page.goto('/#video');
  await expect(page.getByRole('heading', {name:'Nhặt từ',exact:true})).toBeVisible();
  await expect(page.locator('iframe, video, input[type=file]')).toHaveCount(0);
  const lookup = page.waitForRequest(r => r.url().endsWith('/cards/lookup'));
  await termField(page).fill('carry on');
  expect((await lookup).postDataJSON()).toEqual({term:'carry on',online:false});
  await expect(meaningField(page)).toHaveValue('tiếp tục');
  await page.getByLabel(/IPA/i).fill('/ˈkæri ɑːn/');
  await expect(page.getByLabel(/ví dụ tiếng anh/i)).toHaveValue('We can carry on after a short break.');
  await saveCard(page);
  await page.goto('/#review');
  await page.reload();
  await expect(page.locator('[data-study=review-term]')).toHaveText('carry on');
  await page.locator('[data-study=reveal-card]').click();
  await expect(page.getByText('/ˈkæri ɑːn/', {exact:true})).toBeVisible();
  await expect(page.getByText('We can carry on after a short break.', {exact:true})).toBeVisible();
  await expect(page.getByRole('link', {name:/nguồn/i})).toHaveCount(0);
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

test('manually captures a sentence and YouTube link without contacting the source', async ({page}) => {
  const source = 'https://www.youtube.com/watch?v=M7lc1UVf-VE&t=42s';
  const youtubeRequests: string[] = [];
  page.on('request', req => { if (/youtube|youtu\.be/i.test(new URL(req.url()).hostname)) youtubeRequests.push(req.url()); });
  await page.goto('/#capture');
  await termField(page).fill('local notebook entry');
  await meaningField(page).fill('mục ghi chép cá nhân');
  await page.getByLabel(/câu gốc/i).fill('This is a local notebook entry.');
  await page.getByLabel(/link nguồn|liên kết nguồn/i).fill(source);
  await saveCard(page);
  await page.goto('/#review');
  await page.reload();
  await expect(page.locator('[data-study=review-term]')).toHaveText('local notebook entry');
  await page.locator('[data-study=reveal-card]').click();
  await expect(page.getByText('This is a local notebook entry.', {exact:true})).toBeVisible();
  await expect(page.getByRole('link', {name:/nguồn/i})).toHaveAttribute('href',source);
  expect(youtubeRequests).toEqual([]);
  await page.locator('[data-grade=good]').click();
  await expect(page.locator('[data-study=review-status]')).toContainText('Đã ghi lượt ôn');
});

test('review still opens the canonical source of a legacy video card', async ({page}) => {
  await page.goto('/#review');
  const saved = await page.request.post('/api/v1/video/cards', {
    headers:{Origin:'http://127.0.0.1:15173'},
    data:{videoId:'M7lc1UVf-VE',term:'legacy video card',meaning:'thẻ video cũ',sentence:'This card predates the capture form.'},
  });
  expect(saved.status()).toBe(201);
  await page.reload();
  await expect(page.locator('[data-study=review-term]')).toHaveText('legacy video card');
  await page.locator('[data-study=reveal-card]').click();
  await expect(page.getByRole('link',{name:/nguồn/i})).toHaveAttribute('href','https://www.youtube.com/watch?v=M7lc1UVf-VE');
  await page.locator('[data-grade=good]').click();
  await expect(page.locator('[data-study=review-status]')).toContainText('Đã ghi lượt ôn');
});

test('the real workspace has no horizontal overflow at mobile width', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  for (const view of ['home','deck','library','studio','capture','log']) {
    await page.goto(`/#${view}`);
    await page.locator('main h1, main h2').first().waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});

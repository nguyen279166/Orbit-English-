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
  const audioRequests: unknown[] = [];
  await page.route('**/api/v1/speech', route => {
    audioRequests.push(route.request().postDataJSON());
    return route.fulfill({contentType:'audio/wav',body:'test clip'});
  });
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
  await expect.poll(() => audioRequests).toEqual([
    {voice:'am_michael',text:'carry on'},
    {voice:'am_michael',text:'We can carry on after a short break.'},
  ]);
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

test('saves generated IPA and an example in the simplified capture form', async ({page}) => {
  await page.route('**/api/v1/speech', route => route.fulfill({status:503,json:{error:'SPEECH_UNAVAILABLE'}}));
  await page.route('**/api/v1/cards/lookup', route => !route.request().postDataJSON().generate ? route.continue() : route.fulfill({json:{
    meaning:'',phonetic:'/ˈnoʊtbʊk/',exampleEn:'I keep a notebook on my desk.',source:'none',generation:'generated',generatedFields:['phonetic','exampleEn'],
  }}));
  await page.goto('/#capture');
  await expect(page.getByLabel(/câu gốc|liên kết nguồn/i)).toHaveCount(0);
  await termField(page).fill('notebook');
  await meaningField(page).fill('sổ tay');
  const gemini = page.waitForRequest(r => r.url().endsWith('/cards/lookup') && r.postDataJSON().generate === true);
  await page.getByRole('checkbox',{name:'Tự sinh bằng Gemini'}).check();
  expect((await gemini).postDataJSON()).toEqual({term:'notebook',online:false,generate:true});
  await expect(page.getByLabel(/ví dụ tiếng anh/i)).toHaveValue('I keep a notebook on my desk.');
  const request = page.waitForRequest(r => r.url().endsWith('/cards/capture'));
  await saveCard(page);
  expect((await request).postDataJSON()).toEqual({term:'notebook',meaning:'sổ tay',phonetic:'/ˈnoʊtbʊk/',exampleEn:'I keep a notebook on my desk.'});
  await page.goto('/#review');
  await page.reload();
  await expect(page.locator('[data-study=review-term]')).toHaveText('notebook');
  await page.locator('[data-study=reveal-card]').click();
  await expect(page.getByText('I keep a notebook on my desk.', {exact:true})).toBeVisible();
  await expect(page.getByText('/ˈnoʊtbʊk/', {exact:true})).toBeVisible();
  await expect(page.locator('[data-study=review-source], [data-study=review-context]')).toHaveCount(0);
  await page.locator('[data-grade=good]').click();
  await expect(page.locator('[data-study=review-status]')).toContainText('Đã ghi lượt ôn');
});

test('turning Gemini off in one tab disables it in another tab', async ({page,context}) => {
  await page.goto('/#capture');
  const toggle = page.getByRole('checkbox',{name:'Tự sinh bằng Gemini'});
  await toggle.check();
  const other = await context.newPage();
  await other.goto('/#capture');
  const otherToggle = other.getByRole('checkbox',{name:'Tự sinh bằng Gemini'});
  await expect(otherToggle).toBeChecked();
  await toggle.uncheck();
  await expect(otherToggle).not.toBeChecked();
  const lookup = other.waitForRequest(r => r.url().endsWith('/cards/lookup'));
  await termField(other).fill('notebook');
  expect((await lookup).postDataJSON()).toEqual({term:'notebook',online:false});
});

test('review still opens the canonical source of a legacy video card', async ({page}) => {
  await page.route('**/api/v1/speech', route => route.fulfill({status:503,json:{error:'SPEECH_UNAVAILABLE'}}));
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

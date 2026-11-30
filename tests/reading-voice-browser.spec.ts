import { expect, test } from '@playwright/test';

test('uses the selected Kokoro voice in the library and on a newly captured card', async ({page}) => {
  const sent: Array<{voice:string;text:string}> = [];
  await page.route('**/api/v1/speech', route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({status:503,json:{error:'SPEECH_UNAVAILABLE'}});
  });
  await page.goto('/#library');
  const voices = page.getByLabel('Giọng đọc');
  await expect(voices).toHaveValue('am_michael');
  await voices.selectOption('bm_george');
  await page.getByRole('button',{name:'Phát bài nghe Kokoro'}).click();
  await expect(page.getByText(/Chưa tạo được giọng Kokoro/)).toBeVisible();
  expect(sent[0]).toMatchObject({voice:'bm_george',text:expect.stringContaining('practise English')});
  await voices.selectOption('browser');
  await expect(page.getByRole('button',{name:'Phát bài nghe',exact:true})).toBeEnabled();
  await voices.selectOption('bm_george');
  await page.goto('/#review');
  const result = await page.request.post('/api/v1/cards/capture', {
    headers:{Origin:'http://127.0.0.1:15173'},data:{term:'follow through',meaning:'làm đến cùng',exampleEn:'I always follow through.'},
  });
  expect(result.status()).toBe(201);
  await page.reload();
  await expect(voices).toHaveValue('bm_george');
  await expect(page.locator('[data-study=review-term]')).toHaveText('follow through');
  await page.getByRole('button',{name:'Phát âm từ'}).click();
  await expect(page.getByText(/Chưa tạo được giọng Kokoro/)).toBeVisible();
  expect(sent[1]).toEqual({voice:'bm_george',text:'follow through'});
  await expect(page.getByRole('button',{name:'Nghe câu'})).toHaveCount(0);
  await page.locator('[data-study=reveal-card]').click();
  await page.getByRole('button',{name:'Nghe câu'}).click();
  await expect(page.getByText(/Chưa tạo được giọng Kokoro/)).toBeVisible();
  expect(sent[2]).toEqual({voice:'bm_george',text:'I always follow through.'});
  await page.locator('[data-grade=good]').click();
  await expect(page.locator('[data-study=review-status]')).toContainText('Đã ghi lượt ôn');
});

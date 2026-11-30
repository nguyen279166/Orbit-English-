import { expect, test } from '@playwright/test';

test('uses the selected Kokoro voice in the library and on a newly captured card', async ({page}) => {
  const sent: Array<{voice:string;text:string}> = [];
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = async function () {
      if (this.src.startsWith('blob:')) document.body.dataset.testAudioPlays = String(Number(document.body.dataset.testAudioPlays ?? 0) + 1);
    };
  });
  await page.route('**/api/v1/speech', route => {
    const request = route.request().postDataJSON();
    sent.push(request);
    if (['follow through','I always follow through.'].includes(request.text)) return route.fulfill({contentType:'audio/wav',body:Buffer.from('test clip')});
    return route.fulfill({status:503,json:{error:'SPEECH_UNAVAILABLE'}});
  });
  await page.goto('/#library');
  const voices = page.getByLabel('Giọng đọc');
  await expect(voices).toHaveValue('am_michael');
  await voices.selectOption('bm_george');
  await page.getByRole('button',{name:'Phát bài nghe Kokoro'}).click();
  await expect(page.getByText(/Chưa phát được giọng Kokoro/)).toBeVisible();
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
  await expect.poll(() => sent.filter(item => item.text === 'follow through')).toEqual([{voice:'bm_george',text:'follow through'}]);
  await expect.poll(() => sent.filter(item => item.text === 'I always follow through.')).toEqual([{voice:'bm_george',text:'I always follow through.'}]);
  await expect(page.locator('body')).not.toHaveAttribute('data-test-audio-plays','1');
  await page.getByRole('button',{name:'Phát âm từ'}).click();
  await expect(page.locator('body')).toHaveAttribute('data-test-audio-plays','1');
  await expect(page.locator('audio[controls]')).toHaveCount(0);
  await page.getByRole('button',{name:'Phát âm từ'}).click();
  await expect(page.locator('body')).toHaveAttribute('data-test-audio-plays','2');
  expect(sent.filter(item => item.text === 'follow through')).toHaveLength(1);
  await expect(page.getByRole('button',{name:'Nghe câu'})).toHaveCount(0);
  await page.locator('[data-study=reveal-card]').click();
  await page.getByRole('button',{name:'Nghe câu'}).click();
  await expect(page.locator('body')).toHaveAttribute('data-test-audio-plays','3');
  expect(sent.filter(item => item.text === 'I always follow through.')).toHaveLength(1);
  await page.locator('[data-grade=good]').click();
  await expect(page.locator('[data-study=review-status]')).toContainText('Đã ghi lượt ôn');
});

import { chromium, expect, test } from '@playwright/test';

test('captures WebM from a simulated Chrome mic, then saves, decodes and deletes it', async ({baseURL}) => {
  const browser = await chromium.launch({executablePath:process.env.ORBIT_CHROME_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  try {
    const page = await browser.newPage({baseURL,permissions:['microphone']});
    await page.goto('/');
    const result = await page.evaluate(async () => {
      const stream = await navigator.mediaDevices.getUserMedia({audio:true});
      const recorder = new MediaRecorder(stream,{mimeType:'audio/webm'});
      const chunks: Blob[] = [];
      recorder.ondataavailable = event => chunks.push(event.data);
      try {
        await new Promise<void>((resolve,reject) => {
          recorder.onerror = reject;
          recorder.onstop = () => resolve();
          recorder.start();
          setTimeout(() => recorder.stop(),350);
        });
      } finally { stream.getTracks().forEach(track => track.stop()); }
      const path = '/api/v1/output/recordings';
      const response = await fetch(`${path}?label=Chrome+fixture`, {method:'POST',body:new Blob(chunks,{type:'audio/webm'})});
      if (!response.ok) throw new Error(`Upload failed: ${response.status}`);
      const {recording} = await response.json();
      const url = `${path}/${recording.id}`;
      try {
        const audio = new Audio();
        const decoded = await new Promise<boolean>(resolve => {
          const timer = setTimeout(() => resolve(false),5000);
          audio.oncanplay = () => { clearTimeout(timer); resolve(true); };
          audio.onerror = () => { clearTimeout(timer); resolve(false); };
          audio.src = url;
        });
        return {decoded,deleted:(await fetch(url,{method:'DELETE'})).status,after:(await fetch(url)).status};
      } finally { await fetch(url,{method:'DELETE'}); }
    });
    expect(result).toEqual({decoded:true,deleted:204,after:404});
  } finally { await browser.close(); }
});

test('Studio retains a take and its saved/deleted state when switching skills', async ({baseURL}) => {
  const browser = await chromium.launch({executablePath:process.env.ORBIT_CHROME_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  try {
    const page = await browser.newPage({baseURL,permissions:['microphone']});
    await page.goto('/#studio');
    const write = page.getByRole('button',{name:'Viết',exact:true});
    const speak = page.getByRole('button',{name:'Nói',exact:true});
    await speak.click();
    await page.locator('[data-output=record]').click();
    await expect(page.locator('[data-output=transport]')).toHaveAttribute('data-mode','recording');
    await expect(write).toBeDisabled();
    await page.waitForFunction(() => document.querySelector('[data-output=timer]')?.textContent !== '00:00');
    await page.locator('[data-output=stop]').click();
    const preview = page.locator('[data-output=pending-recording]');
    const label = page.locator('[data-output=recording-label]');
    await label.fill('Skill switch fixture');
    await write.click();
    await expect(preview).toBeHidden();
    await speak.click();
    await expect(label).toHaveValue('Skill switch fixture');
    await expect.poll(() => preview.locator('audio').evaluate((element: HTMLAudioElement) => element.readyState)).toBeGreaterThan(0);
    await page.locator('[data-output=save-recording]').click();
    const row = page.locator('[data-output=recording-row]').filter({hasText:'Skill switch fixture'});
    await expect(row).toBeVisible();
    await write.click();
    await speak.click();
    await expect(row).toBeVisible();
    page.once('dialog',dialog => dialog.accept());
    await row.locator('[data-output=delete-recording]').click();
    await expect(row).toHaveCount(0);
    await write.click();
    await speak.click();
    await expect(row).toHaveCount(0);
  } finally { await browser.close(); }
});

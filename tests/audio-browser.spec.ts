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

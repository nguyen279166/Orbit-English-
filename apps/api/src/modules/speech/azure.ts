import type { azureVoiceSchema } from '@orbit/contracts';
import type { z } from 'zod';

export type AzureVoice = z.infer<typeof azureVoiceSchema>;
export type AzureSynthesize = (text:string, voice:AzureVoice, signal:AbortSignal) => Promise<Buffer>;

export function createAzureSpeech({key,region,fetcher = fetch,timeoutMs = 3000}: {
  key?:string; region?:string; fetcher?:typeof fetch; timeoutMs?:number;
}): AzureSynthesize {
  return async (text,voice,signal) => {
    if (!key || !region || !/^[a-z][a-z0-9]{1,30}$/.test(region)) throw new Error('Azure is not configured');
    const escaped = text.replace(/[&<>]/g, c => c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;');
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${voice.slice(0,5)}"><voice name="${voice}">${escaped}</voice></speak>`;
    const response = await fetcher(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method:'POST', redirect:'error', signal:AbortSignal.any([signal,AbortSignal.timeout(timeoutMs)]),
      headers:{'Ocp-Apim-Subscription-Key':key,'Content-Type':'application/ssml+xml',
        'X-Microsoft-OutputFormat':'riff-24khz-16bit-mono-pcm','User-Agent':'Orbit-English'},
      body:ssml,
    });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new Error('Azure is unavailable');
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const {done,value} = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 8_000_000) { await reader.cancel(); throw new Error('Azure audio too large'); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const wav = Buffer.concat(chunks,size);
    if (size <= 44 || wav.toString('ascii',0,4) !== 'RIFF' || wav.toString('ascii',8,12) !== 'WAVE') {
      throw new Error('Invalid Azure audio');
    }
    return wav;
  };
}

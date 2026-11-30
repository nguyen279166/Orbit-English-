import express from 'express';
import request from 'supertest';
import { expect, test, vi } from 'vitest';
import { createAzureSpeech } from '../apps/api/src/modules/speech/azure.js';
import { speechRoutes } from '../apps/api/src/modules/speech/routes.js';

const wave = Buffer.alloc(48);
wave.write('RIFF',0);
wave.write('WAVE',8);
const signal = new AbortController().signal;

test('Azure sends escaped text as SSML to the configured region and returns WAV', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(new Uint8Array(wave)));
  const azure = createAzureSpeech({key:'test-key',region:'southeastasia',fetcher});
  await expect(azure('Coffee & tea < 3','en-GB-RyanNeural',signal)).resolves.toEqual(wave);
  expect(fetcher).toHaveBeenCalledWith('https://southeastasia.tts.speech.microsoft.com/cognitiveservices/v1',expect.objectContaining({
    redirect:'error',body:expect.stringContaining('<voice name="en-GB-RyanNeural">Coffee &amp; tea &lt; 3</voice>'),
  }));
});

test('Azure fails closed on missing configuration, quota errors and invalid audio', async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('',{status:429})).mockResolvedValueOnce(new Response('not audio'));
  await expect(createAzureSpeech({fetcher})('Hello','en-US-GuyNeural',signal)).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
  const azure = createAzureSpeech({key:'test-key',region:'southeastasia',fetcher});
  await expect(azure('Hello','en-US-GuyNeural',signal)).rejects.toThrow();
  await expect(azure('Hello','en-US-GuyNeural',signal)).rejects.toThrow();
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test('Azure aborts a slow request without retrying', async () => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation((_url, options) => new Promise((_resolve, reject) => {
    options?.signal?.addEventListener('abort', () => reject(options.signal?.reason), {once:true});
  }));
  const azure = createAzureSpeech({key:'test-key',region:'southeastasia',fetcher,timeoutMs:5});
  await expect(azure('Hello','en-US-GuyNeural',signal)).rejects.toMatchObject({name:'TimeoutError'});
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test('speech endpoint requires explicit sharing and local requests never invoke Azure', async () => {
  const azure = vi.fn().mockResolvedValue(wave);
  const local = vi.fn().mockResolvedValue(new Uint8Array(wave).buffer);
  const app = express().use(express.json()).use('/speech',speechRoutes(local,azure));
  await request(app).post('/speech').send({text:'Hello',voice:'en-US-GuyNeural'}).expect(400);
  await request(app).post('/speech').send({text:'Hello',voice:'am_michael'}).expect(200);
  expect(azure).not.toHaveBeenCalled();
  await request(app).post('/speech').send({text:'Hello',voice:'en-US-GuyNeural',shareWithAzure:true}).expect(200).expect('Content-Type',/audio\/wav/);
  expect(azure).toHaveBeenCalledTimes(1);
  expect(local).toHaveBeenCalledTimes(1);
});

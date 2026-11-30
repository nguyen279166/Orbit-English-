import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { Router } from 'express';
import { speechRequestSchema, type kokoroVoiceSchema } from '@orbit/contracts';
import type { z } from 'zod';
import { createAzureSpeech } from './azure.js';

type Voice = z.infer<typeof kokoroVoiceSchema>;
type Audio = {audio:Float32Array; sampling_rate:number; toWav():ArrayBuffer};
type Model = {generate(text:string, options:{voice:Voice}):Promise<Audio>};
export type Synthesize = (text:string, voice:Voice) => Promise<ArrayBuffer>;
const requireTool = createRequire(new URL('../../../../../data/kokoro-tool/package.json', import.meta.url));
let model: Model | undefined;
let wav: ((audio:Float32Array,rate:number)=>ArrayBuffer) | undefined;

function chunks(text:string) {
  const segments = Array.from(new Intl.Segmenter('en',{granularity:'sentence'}).segment(text), item => item.segment.trim());
  const out: string[] = [];
  for (const segment of segments) {
    if (segment.length <= 280) { if (segment) out.push(segment); continue; }
    let part = '';
    for (const word of segment.split(/\s+/)) {
      if (word.length > 280) throw new Error('Speech token too long');
      if (part && part.length + word.length + 1 > 280) { out.push(part); part = ''; }
      part = part ? `${part} ${word}` : word;
    }
    if (part) out.push(part);
  }
  const grouped: string[] = [];
  for (const part of out) {
    const last = grouped.at(-1);
    if (last && last.length + part.length + 1 <= 280) grouped[grouped.length - 1] = `${last} ${part}`;
    else grouped.push(part);
  }
  return grouped;
}

async function generate(text:string, voice:Voice) {
  if (!model) {
    const {env,RawAudio} = await import(pathToFileURL(requireTool.resolve('@huggingface/transformers')).href);
    env.allowRemoteModels = false;
    wav = (samples, rate) => new RawAudio(samples,rate).toWav();
    const {KokoroTTS} = await import(pathToFileURL(requireTool.resolve('kokoro-js')).href);
    model = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {device:'cpu',dtype:'q8'});
  }
  // Kokoro's tokenizer truncates long inputs; split longer lessons at sentence boundaries.
  if (text.length <= 280) return (await model!.generate(text,{voice})).toWav();
  const parts: Audio[] = [];
  for (const part of chunks(text)) parts.push(await model!.generate(part,{voice}));
  const rate = parts[0].sampling_rate;
  const gap = Math.round(rate * 0.12);
  const samples = new Float32Array(parts.reduce((size, part) => size + part.audio.length, 0) + gap * (parts.length - 1));
  let offset = 0;
  for (const part of parts) { samples.set(part.audio,offset); offset += part.audio.length + gap; }
  return wav!(samples,rate);
}

export function speechRoutes(synthesize: Synthesize = generate,
  azure = createAzureSpeech({key:process.env.AZURE_SPEECH_KEY?.trim(),region:process.env.AZURE_SPEECH_REGION?.trim()})) {
  const router = Router();
  let busy = false;
  let azureBusy = false;
  router.post('/', async (req,res) => {
    if (!req.is('application/json')) return res.status(415).json({error:'JSON_REQUIRED'});
    const result = speechRequestSchema.safeParse(req.body);
    if (!result.success) return res.status(400).json({error:'INVALID_SPEECH'});
    const input = result.data;
    if ('shareWithAzure' in input) {
      if (azureBusy) return res.status(429).json({error:'SPEECH_BUSY'});
      azureBusy = true;
      const controller = new AbortController();
      const disconnect = () => controller.abort();
      res.once('close',disconnect);
      try {
        const audio = await azure(input.text,input.voice,controller.signal);
        if (!res.destroyed) res.type('audio/wav').send(audio);
      } catch {
        if (!res.destroyed) res.status(503).json({error:'AZURE_SPEECH_UNAVAILABLE'});
      } finally {
        res.off('close',disconnect);
        azureBusy = false;
      }
      return;
    }
    if (busy) return res.status(429).json({error:'SPEECH_BUSY'});
    busy = true;
    try {
      const audio = await synthesize(input.text,input.voice);
      if (!res.destroyed) res.type('audio/wav').send(Buffer.from(audio));
    } catch {
      if (!res.destroyed) res.status(503).json({error:'SPEECH_UNAVAILABLE'});
    } finally { busy = false; }
  });
  return router;
}

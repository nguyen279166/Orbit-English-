import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';

const require = createRequire(new URL('../data/kokoro-tool/package.json',import.meta.url));
const {env} = require('@huggingface/transformers');
env.allowRemoteModels = false;
const {KokoroTTS} = require('kokoro-js');
const model = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{device:'cpu',dtype:'q8'});
const lessons = JSON.parse(await readFile(new URL('../apps/web/src/zip/listening-lessons.json',import.meta.url),'utf8'));
const directory = new URL('../apps/web/public/lesson-audio/',import.meta.url);
await mkdir(directory,{recursive:true});
for (const {id,parts} of lessons) {
  for (const [index,part] of parts.entries()) {
    const sentences = [...new Intl.Segmenter('en',{granularity:'sentence'}).segment(part)].map(({segment}) => segment.trim());
    const chunks = [];
    for (const text of sentences) chunks.push(await model.generate(text,{voice:'am_michael'}));
    const rate = chunks[0].sampling_rate;
    const gap = Math.round(rate * .2);
    const length = chunks.reduce((n,chunk) => n + chunk.audio.length + gap,0);
    const out = Buffer.alloc(44 + length * 2);
    out.write('RIFF'); out.writeUInt32LE(out.length - 8,4); out.write('WAVEfmt ',8);
    out.writeUInt32LE(16,16); out.writeUInt16LE(1,20); out.writeUInt16LE(1,22);
    out.writeUInt32LE(rate,24); out.writeUInt32LE(rate * 2,28); out.writeUInt16LE(2,32); out.writeUInt16LE(16,34);
    out.write('data',36); out.writeUInt32LE(length * 2,40);
    let offset = 44;
    for (const {audio} of chunks) {
      for (const sample of audio) {out.writeInt16LE(Math.round(Math.max(-1,Math.min(1,sample)) * 32767),offset); offset += 2;}
      offset += gap * 2;
    }
    await writeFile(new URL(`${id}-${index}.wav`,directory),out);
    console.log(`${id} part ${index + 1}: ${(length / rate).toFixed(1)}s`);
  }
}

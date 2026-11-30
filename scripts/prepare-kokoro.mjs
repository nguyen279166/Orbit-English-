import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const requireTool = createRequire(new URL('../data/kokoro-tool/package.json', import.meta.url));
const { KokoroTTS } = await import(pathToFileURL(requireTool.resolve('kokoro-js')).href);
const model = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {device:'cpu',dtype:'q8'});
for (const voice of ['am_michael','bm_george']) await model.generate('Hello.', {voice});
console.log('Kokoro and both voices are ready for local playback.');

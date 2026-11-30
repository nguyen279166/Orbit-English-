import { mkdir, mkdtemp, rename, unlink, rmdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The optional tooling lives outside the runtime workspaces and is never bundled.
const tool = new URL('../data/kokoro-tool/package.json', import.meta.url);
const require = createRequire(tool);
const samples = [['small-habits', 'af_heart'], ['quiet-code-review', 'bf_emma']];
const response = await fetch('http://127.0.0.1:5173/api/v1/lessons', {signal:AbortSignal.timeout(8000)});
if (!response.ok) throw new Error(`Could not read local lessons: ${response.status}`);
const { lessons } = await response.json();
const inputs = samples.map(([slug, voice]) => {
  const text = lessons.find(lesson => lesson.slug === slug)?.transcript;
  if (typeof text !== 'string' || !text.trim()) throw new Error(`Missing local lesson: ${slug}`);
  const hash = createHash('sha256').update(text).digest('hex').slice(0,16);
  return { voice, text, name:`${slug}-${hash}.wav` };
});

const { KokoroTTS } = await import(pathToFileURL(require.resolve('kokoro-js')).href);
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {device:'cpu',dtype:'q8'});
const output = new URL('../apps/web/public/lesson-audio/', import.meta.url);
await mkdir(output, {recursive:true});
const stage = await mkdtemp(fileURLToPath(new URL('.staging-', output)));
try {
  for (const {voice, text, name} of inputs) {
    const audio = await tts.generate(text, {voice});
    await audio.save(join(stage, name));
  }
  for (const {name, voice} of inputs) {
    await rename(join(stage, name), fileURLToPath(new URL(name, output)));
    console.log(`Generated ${name} (${voice})`);
  }
} finally {
  for (const {name} of inputs) await unlink(join(stage, name)).catch(error => { if (error.code !== 'ENOENT') throw error; });
  await rmdir(stage);
}

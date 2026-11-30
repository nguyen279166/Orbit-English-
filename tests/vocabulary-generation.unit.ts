import { afterEach, expect, test, vi } from 'vitest';
import { generateVocabulary } from '../apps/api/src/modules/vocabulary/generate.js';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test('uses loopback, sends only the term and requested fields, and returns only missing fields', async () => {
  vi.stubEnv('ORBIT_VOCAB_MODEL','qwen2.5:3b');
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({details:{format:'gguf'}})).mockResolvedValueOnce(Response.json({response:JSON.stringify({
    phonetic:'/ˈnoʊtbʊk/',exampleEn:'I keep a notebook on my desk.',
  })}));
  vi.stubGlobal('fetch',fetcher);
  const missing = {phonetic:false,exampleEn:true};
  await expect(generateVocabulary('notebook',missing)).resolves.toEqual({phonetic:'',exampleEn:'I keep a notebook on my desk.'});
  expect(fetcher.mock.calls[0][0]).toBe('http://127.0.0.1:11434/api/show');
  expect(fetcher.mock.calls[1][0]).toBe('http://127.0.0.1:11434/api/generate');
  expect(JSON.parse(fetcher.mock.calls[1][1]?.body as string).prompt).toBe(JSON.stringify({term:'notebook',missing}));
});

test('rejects unrelated output and handles an unavailable model without throwing', async () => {
  const missing = {phonetic:true,exampleEn:true};
  vi.stubEnv('ORBIT_VOCAB_MODEL','qwen2.5:3b');
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({details:{format:'gguf'}})).mockResolvedValueOnce(Response.json({response:JSON.stringify({
    phonetic:'notebook',exampleEn:'This does not use the requested term.',
  })})).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(Response.json({details:{format:'gguf'},remote_host:'https://example.com'}));
  vi.stubGlobal('fetch',fetcher);
  await expect(generateVocabulary('notebook',missing)).resolves.toEqual({phonetic:'',exampleEn:''});
  await expect(generateVocabulary('notebook',missing)).resolves.toBeNull();
  await expect(generateVocabulary('notebook',missing)).resolves.toBeNull();
  vi.stubEnv('ORBIT_VOCAB_MODEL','');
  await expect(generateVocabulary('notebook',missing)).resolves.toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(4);
});

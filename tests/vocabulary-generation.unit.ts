import { afterEach, expect, test, vi } from 'vitest';
import { generateVocabulary } from '../apps/api/src/modules/vocabulary/generate.js';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const missing = {phonetic:true,exampleEn:true};
const response = (value: unknown, finishReason = 'STOP') => Response.json({candidates:[{finishReason,content:{parts:[
  {thought:true,text:'ignore'}, {text:JSON.stringify(value)},
]}}]});

test('sends only the term and missing fields to Gemini; authenticates only via header', async () => {
  vi.stubEnv('GEMINI_API_KEY','test-key');
  vi.stubEnv('GEMINI_VOCAB_MODEL','');
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response({phonetic:'/ˈnoʊtbʊk/',exampleEn:'I keep a notebook on my desk.'}));
  vi.stubGlobal('fetch',fetcher);
  const onlyExample = {phonetic:false,exampleEn:true};
  await expect(generateVocabulary('notebook',onlyExample)).resolves.toEqual({phonetic:'',exampleEn:'I keep a notebook on my desk.'});
  const [url,req] = fetcher.mock.calls[0];
  expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent');
  expect(new Headers(req?.headers).get('x-goog-api-key')).toBe('test-key');
  expect(req?.body).not.toContain('test-key');
  expect(JSON.parse(req?.body as string).contents).toEqual([{role:'user',parts:[{text:JSON.stringify({term:'notebook',missing:onlyExample})}]}]);
  expect(JSON.parse(req?.body as string).generationConfig.thinkingConfig).toEqual({thinkingLevel:'MINIMAL'});
  expect(req?.redirect).toBe('error');
});

test('handles missing config, quota errors and incomplete or unrelated output', async () => {
  vi.stubEnv('GEMINI_API_KEY','');
  vi.stubEnv('GEMINI_VOCAB_MODEL','gemini-3.6-flash');
  const fetcher = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null,{status:429}))
    .mockResolvedValueOnce(response({},'MAX_TOKENS'))
    .mockResolvedValueOnce(response({phonetic:'notebook',exampleEn:'This is unrelated.'}));
  vi.stubGlobal('fetch',fetcher);
  await expect(generateVocabulary('notebook',missing)).resolves.toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
  vi.stubEnv('GEMINI_API_KEY','test-key');
  await expect(generateVocabulary('notebook',missing)).resolves.toBeNull();
  await expect(generateVocabulary('notebook',missing)).resolves.toBeNull();
  await expect(generateVocabulary('notebook',missing)).resolves.toEqual({phonetic:'',exampleEn:''});
  expect(fetcher).toHaveBeenCalledTimes(3);
});

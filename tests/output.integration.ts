import {randomUUID} from 'node:crypto';
import request from 'supertest';
import {afterAll, expect, test, vi} from 'vitest';
import {writingPrompt} from '@orbit/contracts';
import {createApp} from '../apps/api/src/app.js';
import {connectDatabase} from '../apps/api/src/infra/database.js';

const url = process.env.DATABASE_URL;
if (url !== 'postgresql://orbit_test:orbit_local_test@127.0.0.1:55433/orbit_test') throw new Error('Use npm run test:db.');
const db = connectDatabase(url);
const app = request(createApp(db,{port:14317,origin:'http://127.0.0.1:15173'}));
const host = '127.0.0.1:14317';
const path = '/api/v1/output';
afterAll(() => db.$disconnect());

test('feedback requires consent, sends only the submitted draft and fixed prompt, and filters invented quotes', async () => {
  vi.stubEnv('GEMINI_API_KEY','test-key');
  vi.stubEnv('GEMINI_WRITING_MODEL','');
  const text = 'I updated the tests. Please review the changes.';
  const priority = {quote:'Please review the changes.',suggestion:'Could you sign off on the changes?',reason:'Yêu cầu xác nhận rõ ràng hơn.'};
  const feedback = {summary:'Bài viết rõ.',taskResponse:'Cần xin xác nhận.',coherence:'Trình tự hợp lý.',priorities:[priority]};
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({
    ...feedback,priorities:[priority,{...priority,quote:'invented text'},{...priority,quote:text}],
  })}]}}]})).mockResolvedValueOnce(new Response(null,{status:429})).mockResolvedValueOnce(Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({...feedback,summary:'IELTS band 7'})}]}}]}));
  vi.stubGlobal('fetch',fetcher);
  const send = (body: object) => app.post(`${path}/writing-feedback`).set('Host',host).send(body);
  try {
    await send({text}).expect(400);
    await send({text,consent:false}).expect(400);
    await send({text:'  ',consent:true}).expect(400);
    await send({text,consent:true,history:[]}).expect(400);
    expect(fetcher).not.toHaveBeenCalled();
    await send({text,consent:true}).expect(200,{feedback});
    const [url,options] = fetcher.mock.calls[0];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent');
    expect(new Headers(options?.headers).get('x-goog-api-key')).toBe('test-key');
    expect(JSON.parse(String(options?.body)).contents).toEqual([{role:'user',parts:[{text:JSON.stringify({prompt:writingPrompt.prompt,draft:text})}]}]);
    expect(String(options?.body)).not.toContain('test-key');
    await send({text,consent:true}).expect(429,{error:'FEEDBACK_RATE_LIMITED'});
    await send({text,consent:true}).expect(502,{error:'FEEDBACK_UNAVAILABLE'});
    vi.stubEnv('GEMINI_API_KEY','');
    await send({text,consent:true}).expect(503,{error:'FEEDBACK_NOT_CONFIGURED'});
    expect(fetcher).toHaveBeenCalledTimes(3);
  } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
});

test('preserves a versioned draft and makes revision retries safe', async () => {
  const get = () => app.get(path).set('Host',host);
  const put = (text: string) => app.put(`${path}/draft`).set('Host',host).send({text,version:0});
  const save = (id: string,text: string) => app.post(`${path}/revisions`).set('Host',host).send({id,text});
  const [first,second] = await Promise.all([put('first tab'),put('second tab')]);
  expect([first.status,second.status].sort()).toEqual([200,409]);
  const winner = [first,second].find(r => r.status === 200)!.body.draft;
  expect((await get().expect(200)).body.draft).toEqual(winner);
  await put(winner.text).expect(200);
  const id = randomUUID();
  const revision = (await save(id,winner.text).expect(201)).body;
  await save(id,winner.text).expect(200,revision);
  await save(id,'another draft').expect(409);
  expect((await get()).body.revisions).toEqual([revision.revision]);
});

test('validates audio, supports range playback, and deletes persisted bytes', async () => {
  const upload = () => app.post(`${path}/recordings?label=Practice`).set('Host',host).type('audio/webm');
  await upload().send(Buffer.from('wrong')).expect(400);
  await upload().send(Buffer.alloc(4*1024*1024+1)).expect(413);
  const audio = Buffer.from('1a45dfa300102030','hex');
  const {recording} = (await upload().send(audio).expect(201)).body;
  const media = `${path}/recordings/${recording.id}`;
  const get = () => app.get(media).set('Host',host);
  await get().set('Range','bytes=0-3').expect(206).expect('Content-Range','bytes 0-3/8');
  await get().set('Range','bytes=50-').expect(416);
  expect((await app.get(path).set('Host',host).expect(200)).body.recordings).toEqual([recording]);
  await app.delete(media).set('Host',host).expect(204);
  await get().expect(404);
});

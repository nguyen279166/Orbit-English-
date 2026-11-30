import {randomUUID} from 'node:crypto';
import request from 'supertest';
import {afterAll, expect, test, vi} from 'vitest';
import {createApp} from '../apps/api/src/app.js';
import {connectDatabase} from '../apps/api/src/infra/database.js';
import {excerpt,lesson} from './personal-lesson-fixture.js';

const url = process.env.DATABASE_URL;
if (url !== 'postgresql://orbit_test:orbit_local_test@127.0.0.1:55433/orbit_test') throw new Error('Use npm run test:db.');
const db = connectDatabase(url);
const app = request(createApp(db,{port:14317,origin:'http://127.0.0.1:15173'}));
const path = '/api/v1/lessons';
const host = '127.0.0.1:14317';
afterAll(() => db.$disconnect());

test('searches only the Wikipedia API and returns article metadata, not HTML or images',async () => {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch',fetchMock);
  const search = (body:object) => app.post(`${path}/search`).set('Host',host).send(body);
  try {
    await search({query:'a'}).expect(400);
    await search({query:'urban trees',profile:'private'}).expect(400);
    expect(fetchMock).not.toHaveBeenCalled();
    const article = {id:12,title:'Urban forestry',description:'Care of city trees'};
    fetchMock.mockResolvedValueOnce(Response.json({pages:[{...article,excerpt:'<b>HTML</b>',thumbnail:{url:'https://example.com'}}]}))
      .mockResolvedValueOnce(Response.json({pages:[]})).mockResolvedValueOnce(new Response(null,{status:429}));
    await search({query:' urban trees '}).expect(200,{articles:[article]});
    const [url,options] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://en.wikipedia.org/w/rest.php/v1/search/page?q=urban+trees&limit=8');
    expect(options?.redirect).toBe('error');
    await search({query:'no match'}).expect(200,{articles:[]});
    await search({query:'urban trees'}).expect(429);
  } finally { vi.unstubAllGlobals(); }
});

test('requires separate consent and save, validates source evidence, and retries save without duplicating it',async () => {
  vi.stubEnv('GEMINI_API_KEY','test-key');
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch',fetchMock);
  const provider = (value:unknown) => Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(value)}]}}]});
  const generate = (value:unknown) => app.post(`${path}/generate`).set('Host',host).send(value as object);
  const save = (value:unknown) => app.post(path).set('Host',host).send(value as object);
  const invented = {...lesson,questions:lesson.questions.map(q => ({...q,evidence:'Not in the source'}))};
  const input = {excerpt,level:'B1',consent:true};
  const data = {id:randomUUID(),excerpt,level:'B1',sourceUrl:'https://example.org/story',lesson};
  try {
    await generate({...input,consent:false}).expect(400);
    await generate({...input,sourceUrl:data.sourceUrl}).expect(400);
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(provider(invented)).mockResolvedValueOnce(provider(lesson));
    await generate(input).expect(502);
    await generate(input).expect(200,{lesson});
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).contents[0].parts[0].text).toBe(JSON.stringify({excerpt,level:'B1'}));
    expect(await db.lesson.count({where:{slug:`personal-${data.id}`}})).toBe(0);
    await save({...data,lesson:invented}).expect(400);
    await save({...data,sourceUrl:'javascript:alert(1)'}).expect(400);
    await save(data).expect(200,{slug:`personal-${data.id}`});
    await save(data).expect(200,{slug:`personal-${data.id}`});
    await save({...data,lesson:{...lesson,title:'Changed'}}).expect(409);
    const list = await app.get(path).set('Host',host).expect(200);
    expect(list.body.lessons.find((row:{slug:string}) => row.slug === `personal-${data.id}`).personal).toEqual({excerpt,sourceUrl:data.sourceUrl,questions:lesson.questions});
    expect(fetchMock).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllEnvs(); vi.unstubAllGlobals();
  }
});

import {randomUUID} from 'node:crypto';
import request from 'supertest';
import {afterAll, expect, test} from 'vitest';
import {createApp} from '../apps/api/src/app.js';
import {connectDatabase} from '../apps/api/src/infra/database.js';

const url = process.env.DATABASE_URL;
if (url !== 'postgresql://orbit_test:orbit_local_test@127.0.0.1:55433/orbit_test') throw new Error('Use npm run test:db.');
const db = connectDatabase(url);
const app = request(createApp(db,{port:14317,origin:'http://127.0.0.1:15173'}));
const host = '127.0.0.1:14317';
const path = '/api/v1/output';
afterAll(() => db.$disconnect());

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

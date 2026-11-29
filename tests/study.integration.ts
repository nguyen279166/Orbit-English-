import { connectDatabase } from '../apps/api/src/infra/database.js';
import request from 'supertest';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../apps/api/src/app.js';

const url = process.env.DATABASE_URL;
if (!url || url !== 'postgresql://orbit_test:orbit_local_test@127.0.0.1:55433/orbit_test') {
  throw new Error('Use npm run test:db to start the isolated database.');
}
const db = connectDatabase(url);
const origin = 'http://127.0.0.1:15173';
const app = createApp(db, { origin, port: 14317, clock: () => new Date('2026-11-28T10:00:00Z') });
afterAll(() => db.$disconnect());
const get = (path: string) => request(app).get(path).set('Host', '127.0.0.1:14317');
const post = () => request(app).post('/api/v1/study/completions').set('Host', '127.0.0.1:14317');

test('readiness and concurrent repeat completion persist a single event', async () => {
  await get('/api/ready').expect(200, { ready: true });
  const before = await get('/api/v1/study').expect(200);
  expect(before.body).toEqual({ today: '2026-11-28', entries: {} });
  const input = { studyDate: '2026-11-28', track: 'listen' };
  const result = { today: input.studyDate, entries: { [input.studyDate]: { listen: true } } };
  await Promise.all(Array.from({length: 4}, () => post().send(input).expect(200, result)));
  await get('/api/v1/study').expect(200, result);
  expect(await db.studyCompletion.count()).toBe(1);
});

test('rejects malformed and non-local writes', async () => {
  const valid = { studyDate: '2026-11-28', track: 'speak' };
  await post().set('Origin', 'https://example.org').send(valid).expect(403);
  await post().set('Host', 'other.example').send(valid).expect(403);
  await post().set('Content-Type', 'text/plain').send(JSON.stringify(valid)).expect(415);
  await post().set('Content-Type','application/json').send('{bad').expect(400);
  await post().send({...valid, studyDate: '2026-11-29'}).expect(400, {error:'FUTURE_STUDY_DAY'});
});

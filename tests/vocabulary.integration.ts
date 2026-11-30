import { randomUUID } from 'node:crypto';
import type { ReviewInput } from '@orbit/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { createApp } from '../apps/api/src/app.js';
import { connectDatabase } from '../apps/api/src/infra/database.js';

const url = process.env.DATABASE_URL;
if (!url || url !== 'postgresql://orbit_test:orbit_local_test@127.0.0.1:55433/orbit_test') {
  throw new Error('Use npm run test:db to start the isolated database.');
}
const db = connectDatabase(url);
const startsAt = '2026-11-28T10:00:00.000Z';
let now = new Date(startsAt);
const port = 14317;
const origin = 'http://127.0.0.1:15173';
const host = `127.0.0.1:${port}`;
const app = createApp(db, { origin, port, clock: () => now });
const cardsPath = '/api/v1/cards';
const lesson = {
  slug: `vocabulary-test-${randomUUID()}`,
  title: 'A short detour',
  level: 'B1',
  topic: 'Travel',
  transcript: 'We took a short detour to avoid the crowded main road.',
  question: 'Why did we take a detour?',
  answer: 'To avoid the crowded main road.',
};

beforeAll(async () => { await db.lesson.create({ data: lesson }); });
beforeEach(() => { now = new Date(startsAt); });
afterAll(async () => {
  try {
    await db.$transaction([
      db.cardReview.deleteMany({ where: { card: { lessonSlug: lesson.slug } } }),
      db.card.deleteMany({ where: { lessonSlug: lesson.slug } }),
      db.lesson.deleteMany({ where: { slug: lesson.slug } }),
    ]);
  } finally {
    await db.$disconnect();
  }
});

const get = (path: string) => request(app).get(path).set('Host', host);
const post = (path: string) => request(app).post(path).set('Host', host).set('Origin', origin);
const cardInput = (term: string, meaning: string) => ({
  lessonSlug: lesson.slug, term, meaning, sentence: lesson.transcript,
});
const review = (cardId: string, input: ReviewInput) => post(`${cardsPath}/${cardId}/reviews`).send(input);
const due = () => get(`${cardsPath}/due`).expect(200);

test('looks up a local phrase without requiring an online provider and validates input', async () => {
  const path = `${cardsPath}/lookup`;
  await post(path).send({term:' Carry  On ',online:false}).expect(200,{
    meaning:'tiếp tục',phonetic:'/ˈkæri ɒn/',exampleEn:'We can carry on after a short break.',source:'local',
  });
  await post(path).send({term:'unknown lookup phrase',online:false}).expect(200,{
    meaning:'',phonetic:'',exampleEn:'',source:'none',
  });
  await post(path).send({term:'https://example.com',online:true}).expect(400);
  await post('/api/v1/video/lookup').send({term:'carry on',online:false}).expect(200);
});

test('Gemini requires explicit opt-in and is skipped when the dictionary has both fields', async () => {
  vi.stubEnv('GEMINI_API_KEY','test-key');
  vi.stubEnv('GEMINI_VOCAB_MODEL','gemini-3.6-flash');
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({candidates:[{
    finishReason:'STOP', content:{parts:[{text:JSON.stringify({phonetic:'/ˈnoʊtbʊk/',exampleEn:'I keep a notebook on my desk.'})}]},
  }]}));
  vi.stubGlobal('fetch',fetcher);
  try {
    const lookup = (term:string, generate?:unknown) => post(`${cardsPath}/lookup`).send({term,online:false,generate});
    await lookup('notebook').expect(200);
    await lookup('notebook',false).expect(200);
    await lookup('notebook','true').expect(400);
    await lookup('carry on',true).expect(200);
    await post('/api/v1/video/lookup').send({term:'notebook',online:false,generate:true}).expect(200);
    expect(fetcher).not.toHaveBeenCalled();
    await lookup('notebook',true).expect(200,{meaning:'',phonetic:'/ˈnoʊtbʊk/',exampleEn:'I keep a notebook on my desk.',source:'none',generation:'generated',generatedFields:['phonetic','exampleEn']});
    expect(fetcher).toHaveBeenCalledOnce();
  } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
});

async function createCard(term: string, meaning: string) {
  const input = cardInput(term, meaning);
  const { body } = await post(cardsPath).send(input).expect(201);
  expect(body).toEqual({
    card: { ...input, videoId: null, sourceUrl:null, phonetic:null, exampleEn:null, recallAt:null, id: expect.any(String), version: 0, dueAt: startsAt },
  });
  return { ...input, videoId: null, sourceUrl:null, phonetic:null, exampleEn:null, recallAt:null, id: body.card.id as string, version: 0, dueAt: startsAt };
}

test('keeps partial dictionary details when opted-in Gemini returns 429', async () => {
  vi.stubEnv('GEMINI_API_KEY','test-key');
  vi.stubEnv('GEMINI_VOCAB_MODEL','gemini-3.6-flash');
  const fetcher = vi.fn<typeof fetch>(async url => {
    const host = new URL(String(url)).hostname;
    if (host === 'api.dictionaryapi.dev') return Response.json([{phonetic:'/ˈnoʊtbʊk/'}]);
    if (host === 'api.mymemory.translated.net') return Response.json({responseStatus:200,responseData:{translatedText:'sổ tay'}});
    return new Response(null,{status:429});
  });
  vi.stubGlobal('fetch',fetcher);
  try {
    await post(`${cardsPath}/lookup`).send({term:'notebook',online:true,generate:true}).expect(200,{
      meaning:'sổ tay',phonetic:'/ˈnoʊtbʊk/',exampleEn:'',source:'online',generation:'unavailable',
    });
    expect(fetcher.mock.calls.some(([url]) => new URL(String(url)).hostname === 'generativelanguage.googleapis.com')).toBe(true);
  } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
});

test('captures with or without context, and concurrent duplicates do not overwrite cards', async () => {
  const term = `capture ${randomUUID()}`;
  const path = `${cardsPath}/capture`;
  const input = {term,meaning:'giữ lại'};
  const sourceUrl = 'https://www.youtube.com/watch?v=M7lc1UVf-VE&t=42s';
  const sentence = 'Please keep it for later.';
  try {
    const attempts = await Promise.all([
      post(path).send(input),
      post(path).send({ ...input, term: term.toUpperCase().replace(' ', '  ') }),
    ]);
    expect(attempts.map(r => r.status).sort()).toEqual([201,409]);
    expect(attempts.find(r => r.status === 409)?.body).toEqual({ error:'DUPLICATE_CARD' });
    const standalone = attempts.find(r => r.status === 201)!.body.card;
    expect(standalone).toMatchObject({meaning:input.meaning,lessonSlug:null,videoId:null,sourceUrl:null,sentence:'',dueAt:startsAt});
    const {body:{card:linked}} = await post(path).send({...input,sourceUrl,sentence,phonetic:'/kiːp/',exampleEn:'Keep it.'}).expect(201);
    expect(linked).toMatchObject({sourceUrl,sentence,phonetic:'/kiːp/',exampleEn:'Keep it.'});
    await post(path).send({...input,sourceUrl,sentence,meaning:'khác'}).expect(409);
    await post(path).send({...input,sourceUrl,sentence:'A different sentence.'}).expect(201);
    await post(path).send({...input,sourceUrl:'https://example.com/lesson',sentence}).expect(201);
    expect((await due()).body.cards).toEqual(expect.arrayContaining([standalone, linked]));
    await review(standalone.id,{requestId:randomUUID(),version:0,grade:'good'}).expect(200);
    expect(await db.card.findUniqueOrThrow({where:{id:standalone.id}})).toMatchObject({version:1,sourceUrl:null});
  } finally {
    const where = {termKey:term};
    await db.$transaction([db.cardReview.deleteMany({where:{card:where}}),db.card.deleteMany({where})]);
  }
});

test('capture rejects invalid links, ambiguous sources, and index keys over the byte budget', async () => {
  const path = `${cardsPath}/capture`;
  const input = {term:'invalid source test',meaning:'nghĩa'};
  for (const sourceUrl of ['javascript:alert(1)','//example.com','https:///example.com','https://user:secret@example.com','https://example.com/a b','']) {
    await post(path).send({...input,sourceUrl}).expect(400,{error:'INVALID_CARD'});
  }
  await post(path).send({...input,videoId:'M7lc1UVf-VE'}).expect(400,{error:'INVALID_CARD'});
  await post(path).send({...input,meaning:'nul\0character'}).expect(400,{error:'INVALID_CARD'});
  await post(path).send({...input,sentence:'字'.repeat(800)}).expect(400,{error:'CARD_CONTEXT_TOO_LONG'});
});

test('stores a video source without a lesson and reviews it in the same queue', async () => {
  const videoId = 'M7lc1UVf-VE';
  const input = {videoId, term:'carry on', meaning:'tiếp tục', sentence:'Please carry on.', phonetic:'/ˈkæri ɒn/', exampleEn:'We can carry on after lunch.'};
  await post('/api/v1/video/cards').send({...input,videoId:'https://example.com'}).expect(400);
  const {body:{card}} = await post('/api/v1/video/cards').send(input).expect(201);
  try {
    expect(card).toMatchObject({...input,lessonSlug:null,sourceUrl:null,version:0});
    await post('/api/v1/video/cards').send({...input,term:' CARRY ON '}).expect(409);
    const queue = (await due()).body;
    expect(queue.dueCount).toBeGreaterThanOrEqual(queue.cards.length);
    expect(queue.cards).toContainEqual(card);
    await review(card.id,{requestId:randomUUID(),version:0,grade:'good'}).expect(200);
    expect((await due()).body.cards).not.toContainEqual(card);
  } finally {
    await db.cardReview.deleteMany({where:{cardId:card.id}});
    await db.card.delete({where:{id:card.id}});
  }
});

test('keeps recall cards out of review until the deadline, then resumes normal review', async () => {
  const card = await createCard('recall detour', 'đường vòng');
  const path = `${cardsPath}/${card.id}/recall`;
  const snooze = (version: number) => request(app).put(path).set('Host',host).set('Origin',origin).send({version,days:7});
  const recallAt = '2026-12-05T10:00:00.000Z';
  const hidden = {...card,recallAt,dueAt:recallAt,version:1};
  await snooze(0).expect(200,{card:hidden});
  await snooze(0).expect(409);
  expect((await get(`${cardsPath}/recall`).expect(200)).body.cards).toContainEqual(hidden);
  expect(await db.cardReview.count({where:{cardId:card.id}})).toBe(0);
  now = new Date(new Date(recallAt).getTime() - 1);
  const waiting = (await due()).body;
  expect(waiting.cards).not.toContainEqual(hidden);
  expect(waiting).toMatchObject({nextRecallAt:recallAt,nextRecallInMs:1});
  await review(card.id,{requestId:randomUUID(),version:1,grade:'good'}).expect(409);
  now = new Date(recallAt);
  expect((await get(`${cardsPath}/recall`).expect(200)).body.cards).not.toContainEqual(hidden);
  const returned = (await due()).body;
  expect(returned.cards).toContainEqual(hidden);
  expect(returned).toMatchObject({nextRecallAt:null,nextRecallInMs:null});
  expect(returned.dueCount).toBe(waiting.dueCount + 1);
  await review(card.id,{requestId:randomUUID(),version:1,grade:'good'}).expect(200);
  expect(await db.card.findUniqueOrThrow({where:{id:card.id}})).toMatchObject({recallAt:null,version:2});
  await snooze(2).expect(200);
  const restore = (version:number) => request(app).delete(`${path}/${version}`).set('Host',host).set('Origin',origin);
  await restore(2).expect(409);
  await restore(3).expect(204);
  expect((await due()).body.cards).toContainEqual({...card,dueAt:recallAt,version:4});
});

test('lists the seeded lesson with its practice content', async () => {
  const { body } = await get('/api/v1/lessons').expect(200);
  expect(body.lessons).toContainEqual(lesson);
});

test('creates a contextual card that is immediately due and rejects its normalized duplicate', async () => {
  const card = await createCard('detour', 'a route that goes around something');
  await post(cardsPath).send(cardInput(' ＤＥＴＯＵＲ ', 'a new meaning')).expect(409, { error: 'DUPLICATE_CARD' });
  expect((await due()).body.cards).toContainEqual(card);
  expect(await db.card.count({ where: { lessonSlug: lesson.slug, termKey: 'detour' } })).toBe(1);
});

test('concurrent identical review requests return the same result and schedule only once', async () => {
  const card = await createCard('avoid', 'to stay away from');
  const input = { requestId: randomUUID(), version: card.version, grade: 'good' } as const;
  const dueAt = '2026-11-29T10:00:00.000Z';
  const result = { review: { id: input.requestId, version: 1, dueAt } };
  await Promise.all(Array.from({ length: 4 }, () => review(card.id, input).expect(200, result)));

  expect(await db.cardReview.findMany({ where: { cardId: card.id } })).toEqual([{
    id: input.requestId, cardId: card.id, grade: 'good', version: 1,
    reviewedAt: new Date(startsAt), dueAt: new Date(dueAt),
  }]);
  expect(await db.card.findUniqueOrThrow({ where: { id: card.id } })).toMatchObject({
    version: 1, intervalMinutes: 1440, dueAt: new Date(dueAt),
  });
});

test('distinct concurrent review IDs for the same card version produce one success and one conflict', async () => {
  const card = await createCard('crowded', 'full of people');
  const inputs = (['hard', 'easy'] as const).map((grade) => ({
    requestId: randomUUID(), version: card.version, grade,
  }));
  const responses = await Promise.all(inputs.map((input) => review(card.id, input)));
  expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);

  const winnerIndex = responses.findIndex(({ status }) => status === 200);
  const winner = inputs[winnerIndex];
  const dueAt = winner.grade === 'hard' ? '2026-11-28T16:00:00.000Z' : '2026-12-01T10:00:00.000Z';
  expect(responses[winnerIndex].body).toEqual({ review: { id: winner.requestId, version: 1, dueAt } });
  expect(responses[1 - winnerIndex].body).toEqual({ error: 'REVIEW_CONFLICT' });
  expect(await db.cardReview.findMany({ where: { cardId: card.id } })).toMatchObject([
    { id: winner.requestId, grade: winner.grade, version: 1, dueAt: new Date(dueAt) },
  ]);
  expect(await db.card.findUniqueOrThrow({ where: { id: card.id } })).toMatchObject({ version: 1, dueAt: new Date(dueAt) });
});

test('reusing a review ID with a changed grade conflicts without altering the original review', async () => {
  const card = await createCard('main road', 'the busiest road in an area');
  const input = { requestId: randomUUID(), version: card.version, grade: 'again' } as const;
  const result = { review: { id: input.requestId, version: 1, dueAt: '2026-11-28T10:10:00.000Z' } };
  await review(card.id, input).expect(200, result);
  await review(card.id, { ...input, grade: 'easy' }).expect(409, { error: 'REVIEW_CONFLICT' });
  await review(card.id, input).expect(200, result);
  expect(await db.cardReview.findMany({ where: { cardId: card.id } })).toMatchObject([
    { id: input.requestId, grade: 'again', version: 1, dueAt: new Date(result.review.dueAt) },
  ]);
  expect(await db.card.findUniqueOrThrow({ where: { id: card.id } })).toMatchObject({
    version: 1, intervalMinutes: 10, dueAt: new Date(result.review.dueAt),
  });
});

test('hides rescheduled cards until the exact due time and carries the interval into the next review', async () => {
  const card = await createCard('took', 'used a particular route');
  const firstDueAt = '2026-11-29T10:00:00.000Z';
  const first = { requestId: randomUUID(), version: card.version, grade: 'good' } as const;
  await review(card.id, first).expect(200, { review: { id: first.requestId, version: 1, dueAt: firstDueAt } });

  now = new Date('2026-11-29T09:59:59.999Z');
  expect((await due()).body.cards).not.toContainEqual(expect.objectContaining({ id: card.id }));
  const second = { requestId: randomUUID(), version: 1, grade: 'good' } as const;
  await review(card.id, second).expect(409, { error: 'REVIEW_CONFLICT' });

  now = new Date(firstDueAt);
  expect((await due()).body.cards).toContainEqual({ ...card, version: 1, dueAt: firstDueAt });
  const secondDueAt = '2026-12-01T10:00:00.000Z';
  await review(card.id, second).expect(200, { review: { id: second.requestId, version: 2, dueAt: secondDueAt } });
  expect((await due()).body.cards).not.toContainEqual(expect.objectContaining({ id: card.id }));
  expect(await db.card.findUniqueOrThrow({ where: { id: card.id } })).toMatchObject({
    version: 2, intervalMinutes: 2880, dueAt: new Date(secondDueAt),
  });
});

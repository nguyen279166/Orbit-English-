import { Router } from 'express';
import { Prisma, type PrismaClient } from '@prisma/client';
import { idSchema, newCardSchema, newVideoCardSchema, reviewSchema } from '@orbit/contracts';
import { schedule } from './scheduler.js';
import { studyDay } from '../study/service.js';

const publicCard = { id:true, lessonSlug:true, videoId:true, term:true, meaning:true, sentence:true, version:true, dueAt:true } as const;
const unique = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

export function videoCardRoutes(db: PrismaClient, clock: () => Date) {
  const router = Router();
  router.post('/cards', async (req, res) => {
    if (!req.is('application/json')) return res.status(415).json({error:'JSON_REQUIRED'});
    const result = newVideoCardSchema.safeParse(req.body);
    if (!result.success) return res.status(400).json({error:'INVALID_CARD'});
    const input = result.data;
    const termKey = input.term.normalize('NFKC').toLowerCase();
    if (Buffer.byteLength(input.videoId) + Buffer.byteLength(termKey) + Buffer.byteLength(input.sentence) > 2300) {
      return res.status(400).json({error:'CARD_CONTEXT_TOO_LONG'});
    }
    try {
      const card = await db.card.create({data:{...input,termKey,dueAt:clock()},select:publicCard});
      res.status(201).json({card});
    } catch (error) {
      if (!unique(error)) throw error;
      res.status(409).json({error:'DUPLICATE_CARD'});
    }
  });
  return router;
}

export function vocabularyRoutes(db: PrismaClient, clock: () => Date) {
  const router = Router();
  router.get('/due', async (_req, res) => {
    const where = {dueAt:{lte:clock()}};
    const [cards, dueCount] = await db.$transaction([
      db.card.findMany({where, orderBy:[{dueAt:'asc'},{id:'asc'}], take:50, select:publicCard}),
      db.card.count({where}),
    ], {isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
    res.json({cards,dueCount});
  });
  router.get('/activity', async (_req, res) => {
    const day = studyDay(clock());
    const start = new Date(`${day}T00:00:00+07:00`);
    const reviewed = await db.cardReview.count({where:{reviewedAt:{gte:start,lt:new Date(start.getTime()+86_400_000)}}});
    res.json({reviewed});
  });
  router.post('/', async (req, res) => {
    if (!req.is('application/json')) return res.status(415).json({error:'JSON_REQUIRED'});
    const result = newCardSchema.safeParse(req.body);
    if (!result.success) return res.status(400).json({error:'INVALID_CARD'});
    const input = result.data;
    const termKey = input.term.normalize('NFKC').toLowerCase();
    if (Buffer.byteLength(input.lessonSlug) + Buffer.byteLength(termKey) + Buffer.byteLength(input.sentence) > 2300) {
      return res.status(400).json({error:'CARD_CONTEXT_TOO_LONG'});
    }
    if (!await db.lesson.findUnique({where:{slug:input.lessonSlug},select:{slug:true}})) return res.status(404).json({error:'LESSON_NOT_FOUND'});
    try {
      const card = await db.card.create({data:{...input, termKey, dueAt:clock()},select:publicCard});
      res.status(201).json({card});
    } catch (error) {
      if (!unique(error)) throw error;
      res.status(409).json({error:'DUPLICATE_CARD'});
    }
  });
  router.post('/:id/reviews', async (req,res) => {
    if (!req.is('application/json')) return res.status(415).json({error:'JSON_REQUIRED'});
    const id = idSchema.safeParse(req.params.id);
    const data = reviewSchema.safeParse(req.body);
    if (!id.success || !data.success) return res.status(400).json({error:'INVALID_REVIEW'});
    const cardId = id.data;
    const input = data.data;
    const now = clock();
    const replay = async (db: Pick<PrismaClient, 'cardReview'>) => {
      const found = await db.cardReview.findUnique({where:{id:input.requestId}});
      if (!found) return null;
      return found.cardId === cardId && found.grade === input.grade && found.version === input.version + 1
        ? {id:found.id, dueAt:found.dueAt, version:found.version} : 'conflict' as const;
    };
    let result;
    try {
      result = await db.$transaction(async tx => {
        const previous = await replay(tx);
        if (previous) return previous;
        const card = await tx.card.findUnique({where:{id:cardId}});
        if (!card) return 'missing' as const;
        if (card.version !== input.version || card.dueAt > now) return await replay(tx) ?? 'conflict' as const;
        const next = schedule(input.grade, card.intervalMinutes, now);
        const updated = await tx.card.updateMany({where:{id:cardId,version:input.version},data:{...next,version:{increment:1}}});
        if (!updated.count) return await replay(tx) ?? 'conflict' as const;
        return tx.cardReview.create({data:{id:input.requestId, cardId, grade:input.grade, version:input.version+1, dueAt:next.dueAt, reviewedAt:now},select:{id:true,dueAt:true,version:true}});
      }, {isolationLevel:Prisma.TransactionIsolationLevel.ReadCommitted});
    } catch (error) {
      if (!unique(error)) throw error;
      result = await replay(db) ?? 'conflict';
    }
    if (result === 'missing') return res.status(404).json({error:'CARD_NOT_FOUND'});
    if (result === 'conflict') return res.status(409).json({error:'REVIEW_CONFLICT'});
    res.json({review:result});
  });
  return router;
}

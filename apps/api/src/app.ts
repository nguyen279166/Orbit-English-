import express, { type ErrorRequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import { completionSchema } from '@orbit/contracts';
import { createStudyService } from './modules/study/service.js';
import { videoCardRoutes, vocabularyRoutes } from './modules/vocabulary/routes.js';
import { outputRoutes } from './modules/output/routes.js';
import { speechRoutes } from './modules/speech/routes.js';
import { libraryRoutes } from './modules/library/routes.js';

export function createApp(db: PrismaClient, { origin, port, clock }: { origin: string; port: number; clock?: () => Date }) {
  const app = express();
  app.disable('x-powered-by');
  const study = createStudyService(db, clock);
  const hosts = new Set([`127.0.0.1:${port}`, new URL(origin).host]);
  app.use((req, res, next) => {
    if (!hosts.has(req.get('host') ?? '') || (req.get('origin') && req.get('origin') !== origin)) {
      return res.status(403).json({ error: 'LOCAL_ORIGIN_REQUIRED' });
    }
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/v1/output', outputRoutes(db));
  app.use('/api/v1/lessons', libraryRoutes(db));
  app.use(express.json({ limit: '8kb' }));
  app.use('/api/v1/speech',speechRoutes());
  app.use('/api/v1/cards',vocabularyRoutes(db,clock ?? (() => new Date())));
  app.use('/api/v1/video',videoCardRoutes(db,clock ?? (() => new Date())));
  app.get('/api/ready', async (_req, res) => {
    try {
      await db.$queryRaw`SELECT "personal" FROM "Lesson" LIMIT 0`;
      await db.$queryRaw`SELECT "Lesson"."question", "Card"."videoId", "Card"."version", "Card"."sourceUrl", "CardReview"."id", "StudyCompletion"."track", "WritingDraft"."version", "WritingDraft"."prompt", "WritingRevision"."id", "WritingRevision"."prompt", "Recording"."id" FROM "Lesson" CROSS JOIN "Card" CROSS JOIN "CardReview" CROSS JOIN "StudyCompletion" CROSS JOIN "WritingDraft" CROSS JOIN "WritingRevision" CROSS JOIN "Recording" LIMIT 0`;
      res.json({ ready: true });
    }
    catch { res.status(503).json({ ready: false }); }
  });
  app.get('/api/v1/study', async (_req, res) => { res.json(await study.snapshot()); });
  app.post('/api/v1/study/completions', async (req, res) => {
    if (!req.is('application/json')) return res.status(415).json({ error: 'JSON_REQUIRED' });
    const parsed = completionSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'INVALID_COMPLETION' });
    const result = await study.complete(parsed.data);
    if (!result) return res.status(400).json({ error: 'FUTURE_STUDY_DAY' });
    res.json(result);
  });
  app.use((_req, res) => { res.status(404).json({ error: 'NOT_FOUND' }); });
  const handleError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') { res.status(400).json({ error: 'INVALID_JSON' }); return; }
    if (err.type === 'entity.too.large') { res.status(413).json({ error: 'BODY_TOO_LARGE' }); return; }
    if (err.type === 'encoding.unsupported' || err.type === 'charset.unsupported') { res.status(415).json({error:'UNSUPPORTED_ENCODING'}); return; }
    console.error('Unhandled API error:', err?.code ?? err?.name ?? 'unknown');
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  };
  app.use(handleError);
  return app;
}

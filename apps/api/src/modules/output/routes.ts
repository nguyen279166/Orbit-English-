import express, { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { draftSchema, idSchema, recordingLabelSchema, revisionSchema, writingFeedbackRequestSchema } from '@orbit/contracts';
import { getWritingFeedback } from './writing-feedback.js';

const draftFields = {text:true,prompt:true,version:true} as const;
const recordingFields = {id:true,label:true,createdAt:true} as const;
const orderBy = [{createdAt:'desc'},{id:'desc'}] as const;
const formats = ['audio/webm','audio/ogg'];

export function outputRoutes(db: PrismaClient) {
  const router = Router();
  let feedbackPending = false;
  router.post('/writing-feedback',express.json({limit:'96kb'}),async (req,res) => {
    if (!req.is('application/json')) return res.status(415).json({error:'JSON_REQUIRED'});
    const input = writingFeedbackRequestSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({error:'INVALID_FEEDBACK_REQUEST'});
    if (feedbackPending) return res.status(429).json({error:'FEEDBACK_BUSY'});
    feedbackPending = true;
    const abort = new AbortController();
    res.once('close', () => abort.abort());
    try {
      const result = await getWritingFeedback(input.data.text,input.data.prompt,abort.signal);
      if (!abort.signal.aborted) {
        if (result.status === 200) return res.json({feedback:result.feedback});
        return res.status(result.status).json({error:result.error});
      }
    } finally { feedbackPending = false; }
  });
  router.get('/', async (_req,res) => {
    const [draft,revisions,recordings] = await Promise.all([
      db.writingDraft.findUniqueOrThrow({where:{id:1},select:draftFields}),
      db.writingRevision.findMany({orderBy:[...orderBy],take:50}),
      db.recording.findMany({orderBy:[...orderBy],take:50,select:recordingFields}),
    ]);
    res.json({draft,revisions,recordings});
  });
  router.put('/draft', express.json({limit:'96kb'}), async (req,res) => {
    if (!req.is('application/json')) return res.status(415).json({error:'JSON_REQUIRED'});
    const input = draftSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({error:'INVALID_DRAFT'});
    const {text,prompt,version} = input.data;
    const [draft] = await db.writingDraft.updateManyAndReturn({where:{id:1,version},data:{text,...(prompt === undefined ? {} : {prompt}),version:{increment:1}},select:draftFields});
    if (draft) return res.json({draft});
    const current = await db.writingDraft.findUniqueOrThrow({where:{id:1},select:draftFields});
    if (current.text === text && (prompt === undefined || current.prompt === prompt)) return res.json({draft:current});
    res.status(409).json({error:'DRAFT_CONFLICT',draft:current});
  });
  router.post('/revisions',express.json({limit:'96kb'}),async (req,res) => {
    if (!req.is('application/json')) return res.status(415).json({error:'JSON_REQUIRED'});
    const input = revisionSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({error:'INVALID_REVISION'});
    const written = await db.writingRevision.createMany({data:[input.data],skipDuplicates:true});
    const revision = await db.writingRevision.findUniqueOrThrow({where:{id:input.data.id}});
    if (revision.text !== input.data.text || revision.prompt !== input.data.prompt) return res.status(409).json({error:'REVISION_CONFLICT'});
    res.status(written.count ? 201 : 200).json({revision});
  });
  router.post('/recordings',express.raw({type:formats,limit:'4mb',inflate:false}), async (req,res) => {
    const mime = req.is(formats);
    if (!mime) return res.status(415).json({error:'UNSUPPORTED_AUDIO'});
    const label = recordingLabelSchema.safeParse(req.query.label ?? 'Bài luyện nói');
    const audio: unknown = req.body;
    const signature = mime === 'audio/webm' ? '1a45dfa3' : '4f676753';
    if (!label.success || !Buffer.isBuffer(audio) || audio.length <= 4 || audio.subarray(0,4).toString('hex') !== signature) {
      return res.status(400).json({error:'INVALID_RECORDING'});
    }
    const recording = await db.recording.create({data:{label:label.data,mime,audio:new Uint8Array(audio)},select:recordingFields});
    res.status(201).json({recording});
  });
  router.get('/recordings/:id',async (req,res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({error:'INVALID_RECORDING_ID'});
    const recording = await db.recording.findUnique({where:{id:id.data},select:{audio:true,mime:true}});
    if (!recording) return res.status(404).json({error:'RECORDING_NOT_FOUND'});
    const audio = Buffer.from(recording.audio);
    res.type(recording.mime).set('X-Content-Type-Options','nosniff').set('Accept-Ranges','bytes');
    if (req.get('range')) {
      const ranges = req.range(audio.length, {combine:true});
      if (ranges === -1) return res.status(416).set('Content-Range',`bytes */${audio.length}`).end();
      if (Array.isArray(ranges) && ranges.type === 'bytes' && ranges.length === 1) {
        const {start,end} = ranges[0];
        return res.status(206).set('Content-Range',`bytes ${start}-${end}/${audio.length}`).send(audio.subarray(start,end+1));
      }
    }
    res.send(audio);
  });
  router.delete('/recordings/:id',async (req,res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({error:'INVALID_RECORDING_ID'});
    await db.recording.deleteMany({where:{id:id.data}});
    res.status(204).end();
  });
  return router;
}

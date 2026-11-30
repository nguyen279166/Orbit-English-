import { z } from 'zod';
export * from './personal-lesson.js';
export * from './article-search.js';

export const studyDaySchema = z.iso.date();
export const trackSchema = z.enum(['listen', 'speak', 'write']);
export const completionSchema = z.strictObject({ studyDate: studyDaySchema, track: trackSchema });
export const studySchema = z.object({
  today: studyDaySchema,
  entries: z.record(studyDaySchema, z.partialRecord(trackSchema, z.literal(true))),
});
export type Track = z.infer<typeof trackSchema>;
export type Completion = z.infer<typeof completionSchema>;
export type Study = z.infer<typeof studySchema>;

export const newCardSchema = z.strictObject({
  lessonSlug: z.string().min(1).max(100), term: z.string().trim().min(1).max(120),
  meaning: z.string().trim().min(1).max(240), sentence: z.string().trim().min(1).max(800),
  phonetic: z.string().trim().min(1).max(120).optional(), exampleEn: z.string().trim().min(1).max(400).optional(),
});
export const recallSchema = z.strictObject({version:z.number().int().min(0).max(2147483646), days:z.number().int().min(1).max(365)});
export const gradeSchema = z.enum(['again', 'hard', 'good', 'easy']);
export const newVideoCardSchema = newCardSchema.omit({lessonSlug: true}).extend({videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/)});
export const cardSourceUrlSchema = z.string().trim().max(2048).refine(value => {
  if (!/^https?:\/\/[^/\\\s?#]+/i.test(value) || /[\s\\\u0000-\u001f\u007f]/.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch { return false; }
});
export const newCaptureCardSchema = newCardSchema.omit({lessonSlug: true}).extend({
  sentence: z.string().trim().max(800).default(''), sourceUrl: cardSourceUrlSchema.optional(),
}).refine(fields => !Object.values(fields).some(value => value?.includes('\0')));
export const idSchema = z.uuid();
export const reviewSchema = z.strictObject({ requestId: idSchema, version: z.number().int().min(0).max(2147483646), grade: gradeSchema });
export type Grade = z.infer<typeof gradeSchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;

export const writingPromptTextSchema = z.string().max(2000);
export const draftSchema = z.strictObject({text:z.string().max(12000),prompt:writingPromptTextSchema.optional(),version:z.number().int().min(0).max(2147483646)});
export const kokoroVoices = [
  {id:'am_michael',label:'Michael — nam Mỹ'},
  {id:'bm_george',label:'George — nam Anh'},
] as const;
export const kokoroVoiceSchema = z.enum(['am_michael','bm_george']);
export const speechRequestSchema = z.strictObject({voice:kokoroVoiceSchema,text:z.string().trim().min(1).max(1500)});
export const writingPrompt = {
  title:'Short follow-up note after a review',
  prompt:'Write a concise 70–110 word message to a teammate summarizing what you changed after their code review and asking for sign-off.',
} as const;
export const writingFeedbackRequestSchema = z.strictObject({text:z.string().min(1).max(12000).refine(text => !!text.trim()),prompt:writingPromptTextSchema.default(writingPrompt.prompt),consent:z.literal(true)});
const feedbackNote = z.string().trim().min(1).max(800);
export const writingFeedbackSchema = z.strictObject({
  summary:feedbackNote,taskResponse:feedbackNote,coherence:feedbackNote,
  priorities:z.array(z.strictObject({quote:z.string().min(1).max(240).refine(text => !!text.trim()),suggestion:feedbackNote.max(320),reason:feedbackNote})).max(3),
});
export const revisionSchema = z.strictObject({id:idSchema,text:z.string().max(12000).refine(text => !!text.trim()),prompt:writingPromptTextSchema.default(writingPrompt.prompt)});
export const recordingLabelSchema = z.string().trim().max(100).min(1);

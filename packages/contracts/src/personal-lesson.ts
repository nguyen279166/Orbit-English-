import {z} from 'zod';

export const lessonLevel = z.enum(['B1','B2']);
const excerpt = z.string().trim().min(80).max(6000);
const field = (max:number) => z.string().trim().min(1).max(max);
export const lessonGenerationSchema = z.strictObject({excerpt,level:lessonLevel,consent:z.literal(true)});
export const lessonQuizSchema = z.strictObject({
  prompt:field(250),options:z.array(field(180)).length(4).refine(options => new Set(options.map(o => o.toLowerCase())).size === 4),
  correctIndex:z.number().int().min(0).max(3),explanationVi:field(500),evidence:field(500),
});
export const generatedLessonSchema = z.strictObject({
  title:field(120),reading:field(1400),questions:z.array(lessonQuizSchema).min(3).max(5),
}).refine(lesson => new Set(lesson.questions.map(q => q.prompt.toLowerCase())).size === lesson.questions.length);

export const lessonSourceUrlSchema = z.union([z.literal(''),z.string().max(1500).pipe(z.url({protocol:/^https?$/})).refine(value => {
  const url = new URL(value);
  return !url.username && !url.password;
})]);

export function hasLessonEvidence(lesson:GeneratedLesson, source:string) {
  return lesson.questions.every(q => source.includes(q.evidence));
}

export const savePersonalLessonSchema = z.strictObject({
  id:z.uuid(),excerpt,level:lessonLevel,sourceUrl:lessonSourceUrlSchema,lesson:generatedLessonSchema,
}).refine(input => hasLessonEvidence(input.lesson,input.excerpt));

export type GeneratedLesson = z.infer<typeof generatedLessonSchema>;
export type LessonQuiz = z.infer<typeof lessonQuizSchema>;

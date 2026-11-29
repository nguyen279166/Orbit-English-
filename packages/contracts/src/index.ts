import { z } from 'zod';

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

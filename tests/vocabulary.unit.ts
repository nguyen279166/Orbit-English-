import { newCardSchema, reviewSchema, type Grade } from '@orbit/contracts';
import { expect, test } from 'vitest';
import { schedule } from '../apps/api/src/modules/vocabulary/scheduler.js';

const fixtures: [Grade, number, number, string][] = [
  ['again', 0, 10, '2026-11-28T10:10:00.000Z'],
  ['hard', 0, 360, '2026-11-28T16:00:00.000Z'],
  ['good', 0, 1440, '2026-11-29T10:00:00.000Z'],
  ['easy', 0, 4320, '2026-12-01T10:00:00.000Z'],
  ['again', 4320, 10, '2026-11-28T10:10:00.000Z'],
  ['hard', 361, 434, '2026-11-28T17:14:00.000Z'],
  ['good', 1440, 2880, '2026-11-30T10:00:00.000Z'],
  ['easy', 2880, 8640, '2026-12-04T10:00:00.000Z'],
  ['easy', 525600, 525600, '2027-11-28T10:00:00.000Z'],
];

test.each(fixtures)('schedules %s from %i minutes to %i minutes', (grade, previous, intervalMinutes, dueAt) => {
  const now = new Date('2026-11-28T10:00:00.000Z');
  expect(schedule(grade, previous, now)).toEqual({ intervalMinutes, dueAt: new Date(dueAt) });
  expect(now.toISOString()).toBe('2026-11-28T10:00:00.000Z');
});

test('trims contextual card text and rejects blank or unknown fields', () => {
  const input = { lessonSlug: 'travel', term: ' detour ', meaning: ' another route ', sentence: ' We took a detour. ' };
  expect(newCardSchema.parse(input)).toEqual({
    lessonSlug: 'travel', term: 'detour', meaning: 'another route', sentence: 'We took a detour.',
  });
  expect(newCardSchema.safeParse({ ...input, sentence: ' ' }).success).toBe(false);
  expect(newCardSchema.safeParse({ ...input, dueAt: '2026-11-28T10:00:00.000Z' }).success).toBe(false);
});

test('requires a review UUID, a nonnegative integer version and a known grade', () => {
  const input = { requestId: '500bf62b-413c-48a9-8ee8-96f037974f66', version: 0, grade: 'good' };
  expect(reviewSchema.parse(input)).toEqual(input);
  for (const invalid of [
    { ...input, requestId: 'missing-uuid' },
    { ...input, version: -1 },
    { ...input, version: 0.5 },
    { ...input, version: 2147483647 },
    { ...input, grade: 'perfect' },
    { ...input, extra: true },
  ]) expect(reviewSchema.safeParse(invalid).success).toBe(false);
});

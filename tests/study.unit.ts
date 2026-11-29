import { expect, test } from 'vitest';
import { studyDay } from '../apps/api/src/modules/study/service.js';
import { completionSchema } from '@orbit/contracts';

test('assigns dates at midnight in Vietnam, not UTC', () => {
  expect(studyDay(new Date('2026-11-30T16:59:59Z'))).toBe('2026-11-30');
  expect(studyDay(new Date('2026-11-30T17:00:00Z'))).toBe('2026-12-01');
});

test('rejects invalid date, track and unknown fields', () => {
  for (const input of [
    { studyDate: '2026-02-30', track: 'listen' },
    { studyDate: '2026-02-01', track: 'wander' },
    { studyDate: '2026-02-01', track: 'write', extra: true },
  ]) expect(completionSchema.safeParse(input).success).toBe(false);
});

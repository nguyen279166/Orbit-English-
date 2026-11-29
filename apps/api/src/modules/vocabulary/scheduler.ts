import type { Grade } from '@orbit/contracts';

const day = 1440;
export function schedule(grade: Grade, previous: number, now: Date) {
  const intervals = {
    again: 10,
    hard: Math.max(360, Math.ceil(previous * 1.2)),
    good: Math.max(day, Math.ceil(previous * 2)),
    easy: Math.max(3 * day, Math.ceil(previous * 3)),
  };
  const intervalMinutes = Math.min(365 * day, intervals[grade]);
  return { intervalMinutes, dueAt: new Date(now.getTime() + intervalMinutes * 60_000) };
}

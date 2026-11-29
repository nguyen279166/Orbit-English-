import type { PrismaClient } from '@prisma/client';
import type { Completion, Study } from '@orbit/contracts';

const localCalendar = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });

export function studyDay(now: Date) {
  const parts = Object.fromEntries(localCalendar.formatToParts(now).map(({type, value}) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function createStudyService(db: PrismaClient, clock = () => new Date()) {
  async function snapshot(today = studyDay(clock())): Promise<Study> {
    const rows = await db.studyCompletion.findMany({ orderBy: { studyDate: 'desc' } });
    const entries: Study['entries'] = {};
    for (const {studyDate, track} of rows) (entries[studyDate.toISOString().slice(0, 10)] ??= {})[track] = true;
    return { today, entries };
  }

  async function complete(input: Completion) {
    const today = studyDay(clock());
    if (input.studyDate > today) return null;
    // The composite primary key arbitrates concurrent requests across processes and tabs.
    await db.studyCompletion.createMany({
      data: [{ studyDate: new Date(`${input.studyDate}T00:00:00Z`), track: input.track }],
      skipDuplicates: true,
    });
    return snapshot(today);
  }

  return {snapshot, complete};
}

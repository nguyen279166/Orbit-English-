import { HardDrive } from 'lucide-react';
import type { SkillKey, StudyLogEntry } from '../types/orbit';

const SKILL_META: Array<{ key: SkillKey; labelVi: string; accent: string }> = [
  { key: 'listening', labelVi: 'Nghe · Đọc', accent: 'text-[var(--oe-accent-signal)]' },
  { key: 'vocab', labelVi: 'Từ vựng', accent: 'text-[var(--oe-accent-cobalt)]' },
  { key: 'speaking', labelVi: 'Nói', accent: 'text-[var(--oe-accent-ok)]' },
  { key: 'writing', labelVi: 'Viết', accent: 'text-[var(--oe-ink-primary)]' },
];

export function StudyLogView({entries, reviewed, connected}: {entries: StudyLogEntry[]; reviewed: number | null; connected: boolean}) {
  return <div className="space-y-6">
    <section className="oe-panel rounded-md p-5 space-y-2">
      <h1 className="font-display text-xl font-bold">Nhật ký học tập</h1>
      <p id="review-activity" role="status">{reviewed === null ? 'Chưa tải được số lượt ôn thẻ.' : `Hôm nay: ${reviewed} lượt ôn thẻ.`}</p>
      <p className="text-sm text-[var(--oe-ink-muted)]">{!connected ? 'Chưa kết nối được nhật ký.' : !entries.length ? 'Chưa ghi nhận buổi học nào.' : 'Các buổi học đã được ghi lại.'}</p>
    </section>
      <section className="oe-panel rounded-md p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-[var(--oe-border-grid)] pb-3">
          <h2 className="font-display text-base font-semibold text-[var(--oe-ink-primary)]">
            Dòng thời gian theo ngày
          </h2>
          <span className="font-mono-tech text-xs text-[var(--oe-ink-muted)]">
            {entries.length} mục
          </span>
        </div>

        <ul className="divide-y divide-[var(--oe-border-grid)]">
          {entries.map((entry) => {
            const meta = SKILL_META.find((s) => s.key === entry.skill);
            return (
              <li
                key={entry.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-medium ${meta?.accent || 'text-[var(--oe-ink-secondary)]'}`}
                    >
                      {meta?.labelVi}
                    </span>
                    <span aria-hidden="true" className="text-[var(--oe-border-strong)]">
                      ·
                    </span>
                    <span className="font-medium text-[var(--oe-ink-primary)]">{entry.titleVi}</span>
                  </div>
                  <div className="text-xs text-[var(--oe-ink-muted)]">{entry.detailVi}</div>
                </div>

                <div className="font-mono-tech text-xs text-[var(--oe-ink-muted)] whitespace-nowrap">
                  {entry.durationMin ? `${entry.durationMin}p · ` : ''}
                  {entry.timeLabel}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    <section className="oe-panel rounded-md p-5 flex items-center gap-3 text-sm">
      <HardDrive className="size-4" aria-hidden="true" /> Dữ liệu được lưu trên máy này bằng PostgreSQL.
    </section>
  </div>;
}
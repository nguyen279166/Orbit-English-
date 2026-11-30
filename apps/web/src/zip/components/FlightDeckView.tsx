import { ArrowRight, BookOpen, Layers, Mic, PenLine } from 'lucide-react';
import { Lesson, PreviewTab, ScreenId, StudyLogEntry } from '../types/orbit';
import { formatTimecode } from '../utils/studyLogic';
import { SessionDeck } from './SessionDeck';

interface FlightDeckViewProps {
  featuredLesson: Lesson;
  dueCount: number | null;
  recentLogs: StudyLogEntry[];
  completedToday: number | null;
  onOpenLesson: (lessonId: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenPreview: (tab: PreviewTab) => void;
}

export function FlightDeckView({
  featuredLesson,
  dueCount,
  recentLogs,
  completedToday,
  onOpenLesson,
  onNavigate,
  onOpenPreview,
}: FlightDeckViewProps) {
  return (
    <div className="space-y-6">
      {/* Primary above-the-fold workstation */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Primary next action & direct shortcuts */}
        <div className="lg:col-span-7 oe-panel rounded-md p-5 sm:p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--oe-ink-muted)] border-b border-[var(--oe-border-grid)] pb-3">
              <span className="font-mono-tech text-[var(--oe-accent-cobalt)] font-medium">
                01. Nhiệm vụ kế tiếp
              </span>
              <span className="font-mono-tech">
                {featuredLesson.code} · {featuredLesson.level} · {formatTimecode(featuredLesson.durationSec)}
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--oe-ink-primary)] text-balance">
                {featuredLesson.title}
              </h1>
              <p className="text-sm text-[var(--oe-ink-secondary)] leading-relaxed max-w-2xl">
                {featuredLesson.summaryVi}
              </p>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--oe-ink-muted)]">
                <span>{featuredLesson.topicVi}</span>
                <span className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true">·</span>
                  <span>{featuredLesson.highlights.length} cụm từ gợi ý</span>
                </span>
                <span className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true">·</span>
                  <span>1 câu hỏi đọc hiểu</span>
                </span>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenLesson(featuredLesson.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--oe-accent-signal)] hover:bg-[var(--oe-accent-signal-hover)] text-[var(--oe-accent-signal-ink)] font-semibold text-sm rounded transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                Mở bài học ngay
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('review')}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--oe-bg-raised)] hover:bg-[var(--oe-bg-hover)] text-[var(--oe-ink-primary)] border border-[var(--oe-border-strong)] font-medium text-sm rounded transition-colors whitespace-nowrap shrink-0"
              >
                <Layers className="w-4 h-4 text-[var(--oe-accent-cobalt)]" aria-hidden="true" />
                {(dueCount ?? 0) > 0 ? `Ôn ${dueCount} thẻ đến hạn` : 'Xem hàng đợi thẻ'}
              </button>
            </div>
          </div>

          {/* Starter status & speaking/writing shortcut bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[var(--oe-border-grid)]">
            <div className="bg-[var(--oe-bg-raised)] border border-[var(--oe-border-grid)] rounded px-3.5 py-3">
              <div className="text-xs text-[var(--oe-ink-muted)]">Thẻ đến hạn</div>
              <div className="mt-1 font-mono-tech text-xl font-semibold text-[var(--oe-ink-primary)]">
                {dueCount ?? '—'}{' '}
              </div>
            </div>

            <div className="bg-[var(--oe-bg-raised)] border border-[var(--oe-border-grid)] rounded px-3.5 py-3">
              <div className="text-xs text-[var(--oe-ink-muted)]">Hôm nay (đã ghi)</div>
              <div className="mt-1 font-mono-tech text-xl font-semibold text-[var(--oe-ink-primary)]">
                {completedToday ?? '—'}{' '}
                <span className="text-xs font-normal text-[var(--oe-ink-muted)]">/ 3 kỹ năng</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="bg-[var(--oe-bg-raised)] hover:bg-[var(--oe-bg-hover)] border border-[var(--oe-border-grid)] hover:border-[var(--oe-border-strong)] rounded px-3.5 py-3 text-left transition-colors group"
            >
              <div className="flex items-center justify-between text-xs text-[var(--oe-ink-muted)]">
                <span>Luyện Nói · Viết</span>
                <ArrowRight
                  className="w-3.5 h-3.5 text-[var(--oe-ink-muted)] group-hover:text-[var(--oe-ink-primary)]"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-1.5 flex items-center gap-3 text-xs font-medium text-[var(--oe-ink-primary)]">
                <span className="inline-flex items-center gap-1">
                  <Mic className="w-3.5 h-3.5 text-[var(--oe-accent-signal)]" aria-hidden="true" />
                  Thu âm
                </span>
                <span className="text-[var(--oe-border-strong)]">|</span>
                <span className="inline-flex items-center gap-1">
                  <PenLine className="w-3.5 h-3.5 text-[var(--oe-accent-cobalt)]" aria-hidden="true" />
                  Viết nháp
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Right: Practical 20-minute Session Hardware Deck */}
        <div className="lg:col-span-5 flex flex-col">
          <SessionDeck
            dueCount={dueCount ?? 0}
            featuredLessonTitle={featuredLesson.title}
            onOpenFeaturedLesson={() => onOpenLesson(featuredLesson.id)}
            onOpenReview={() => onNavigate('review')}
            onOpenStudio={() => onNavigate('studio')}
          />
        </div>
      </section>

      {/* Secondary row: Recent starter log & optional simulated preview links */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 oe-panel rounded-md p-5">
          <div className="flex items-center justify-between border-b border-[var(--oe-border-grid)] pb-3 mb-3">
            <h2 className="font-display text-base font-semibold text-[var(--oe-ink-primary)]">
              03. Ghi chép gần đây
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('log')}
              className="text-xs font-semibold text-[var(--oe-accent-cobalt)] hover:underline whitespace-nowrap"
            >
              Mở Nhật ký học
            </button>
          </div>

          <ul className="divide-y divide-[var(--oe-border-grid)]">
            {recentLogs.slice(0, 3).map((entry) => (
              <li
                key={entry.id}
                className="py-2.5 flex items-center justify-between gap-4 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[var(--oe-ink-primary)] truncate">
                    {entry.titleVi}
                  </div>
                  <div className="text-xs text-[var(--oe-ink-muted)] truncate">
                    {entry.detailVi}
                  </div>
                </div>
                <span className="font-mono-tech text-xs text-[var(--oe-ink-muted)] whitespace-nowrap shrink-0">
                  {entry.timeLabel}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 oe-panel rounded-md p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="font-mono-tech text-xs text-[var(--oe-ink-muted)]">
              04. Mô-đun mở rộng
            </div>
            <h2 className="mt-1 font-display text-base font-semibold text-[var(--oe-ink-primary)]">
              Video Lab
            </h2>
            <p className="mt-1 text-xs text-[var(--oe-ink-secondary)] leading-relaxed">
              Phát YouTube và nhập bản chép lời để lưu thẻ theo ngữ cảnh.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenPreview('video-lab')}
              className="px-3.5 py-2.5 bg-[var(--oe-bg-raised)] hover:bg-[var(--oe-bg-hover)] border border-[var(--oe-border-grid)] rounded text-left transition-colors"
            >
              <div className="text-xs font-semibold text-[var(--oe-ink-primary)]">Video Lab</div>
              <div className="text-[11px] text-[var(--oe-ink-muted)] mt-0.5">
                YouTube + nhập SRT/VTT
              </div>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

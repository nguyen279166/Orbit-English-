import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { formatTimecode } from '../utils/studyLogic';

interface SessionDeckProps {
  dueCount: number;
  featuredLessonTitle: string;
  onOpenFeaturedLesson: () => void;
  onOpenReview: () => void;
  onOpenStudio: () => void;
}

const SESSION_DURATION_SEC = 20 * 60;

export function SessionDeck({
  dueCount,
  featuredLessonTitle,
  onOpenFeaturedLesson,
  onOpenReview,
  onOpenStudio,
}: SessionDeckProps) {
  const [remainingSec, setRemainingSec] = useState(SESSION_DURATION_SEC);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const progressPct = Math.round(
    ((SESSION_DURATION_SEC - remainingSec) / SESSION_DURATION_SEC) * 100,
  );

  return (
    <div className="oe-panel rounded-md p-4 sm:p-5 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between text-xs text-[var(--oe-ink-muted)] border-b border-[var(--oe-border-grid)] pb-2.5">
        <span className="font-mono-tech text-[var(--oe-accent-cobalt)] font-medium">
          02. ĐỒNG HỒ PHIÊN 20 PHÚT
        </span>
        <span className="font-mono-tech">{progressPct}%</span>
      </div>

      {/* Recessed OLED Countdown Readout */}
      <div className="oe-oled rounded p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono-tech text-[11px] text-[var(--oe-oled-muted)]">
              {running ? 'ĐANG TÍNH GIỜ PHIÊN' : 'SẴN SÀNG BẮT ĐẦU'}
            </div>
            <div className="font-mono-tech text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--oe-oled-ink)] mt-0.5">
              {formatTimecode(remainingSec)}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              aria-label={running ? 'Tạm dừng đồng hồ 20 phút' : 'Bắt đầu đồng hồ 20 phút'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[var(--oe-oled-accent)] text-[#141517] font-semibold text-xs whitespace-nowrap transition-opacity hover:opacity-90"
            >
              {running ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  Tạm dừng
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Chạy giờ
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setRemainingSec(SESSION_DURATION_SEC);
              }}
              aria-label="Đặt lại đồng hồ 20 phút"
              className="p-2 rounded border border-[var(--oe-oled-border)] text-[var(--oe-oled-muted)] hover:text-[var(--oe-oled-ink)] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="h-1.5 w-full bg-[#262a31] rounded-sm overflow-hidden">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full bg-[var(--oe-oled-ice)] transition-[width]"
          />
        </div>
      </div>

      {/* Direct 3-step session checklist */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-[var(--oe-ink-secondary)]">
          Lộ trình gợi ý cho phiên này
        </div>

        <div className="divide-y divide-[var(--oe-border-grid)] border border-[var(--oe-border-grid)] rounded bg-[var(--oe-bg-raised)]">
          <button
            type="button"
            onClick={onOpenFeaturedLesson}
            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs hover:bg-[var(--oe-bg-hover)] transition-colors"
          >
            <span className="truncate">
              <span className="font-mono-tech text-[var(--oe-accent-signal)] mr-2">01</span>
              <span className="font-medium text-[var(--oe-ink-primary)]">
                Nghe & lưu 1 cụm: {featuredLessonTitle}
              </span>
            </span>
            <span className="font-mono-tech text-[var(--oe-ink-muted)] shrink-0">~8p</span>
          </button>

          <button
            type="button"
            onClick={onOpenReview}
            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs hover:bg-[var(--oe-bg-hover)] transition-colors"
          >
            <span className="truncate">
              <span className="font-mono-tech text-[var(--oe-accent-cobalt)] mr-2">02</span>
              <span className="font-medium text-[var(--oe-ink-primary)]">
                {dueCount > 0 ? `Ôn ${dueCount} thẻ đến hạn` : 'Kiểm tra hàng đợi thẻ'}
              </span>
            </span>
            <span className="font-mono-tech text-[var(--oe-ink-muted)] shrink-0">~5p</span>
          </button>

          <button
            type="button"
            onClick={onOpenStudio}
            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs hover:bg-[var(--oe-bg-hover)] transition-colors"
          >
            <span className="truncate">
              <span className="font-mono-tech text-[var(--oe-accent-ok)] mr-2">03</span>
              <span className="font-medium text-[var(--oe-ink-primary)]">
                1 lượt Nói 45s hoặc Viết ngắn
              </span>
            </span>
            <span className="font-mono-tech text-[var(--oe-ink-muted)] shrink-0">~7p</span>
          </button>
        </div>
      </div>
    </div>
  );
}

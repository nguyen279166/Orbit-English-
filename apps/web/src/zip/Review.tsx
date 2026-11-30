import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, RotateCcw, Volume2 } from 'lucide-react';
import { reviewSchema, type Grade, type ReviewInput } from '@orbit/contracts';

type DueCard = {
  id: string;
  term: string;
  sentence: string;
  meaning: string;
  lessonSlug: string | null;
  videoId: string | null;
  version: number;
};

type PendingReview = { id: string; body: ReviewInput };
type Outcome = 'success' | 'stale' | 'rejected' | 'retry';

const pendingKey = 'orbit:pending-review:v1';
const ratings = [
  { grade: 'again', label: 'Again', hint: 'Chưa nhớ', tone: 'border-[var(--oe-accent-danger)]/60 hover:bg-[var(--oe-accent-danger)]/10' },
  { grade: 'hard', label: 'Hard', hint: 'Nhớ vất vả', tone: 'border-[var(--oe-accent-warn)]/60 hover:bg-[var(--oe-accent-warn)]/10' },
  { grade: 'good', label: 'Good', hint: 'Nhớ đúng', tone: 'border-[var(--oe-accent-cobalt)]/70 hover:bg-[var(--oe-accent-cobalt)]/10' },
  { grade: 'easy', label: 'Easy', hint: 'Nhớ ngay', tone: 'border-[var(--oe-accent-ok)]/70 hover:bg-[var(--oe-accent-ok)]/10' },
] as const;

// Keep the transaction across view mounts, even when sessionStorage is blocked.
let pendingReview: PendingReview | null | undefined;
let reviewFlight: { entry: PendingReview; result: Promise<Outcome> } | undefined;

function readPending() {
  if (pendingReview !== undefined) return pendingReview;
  try {
    const entry = JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null');
    const body = reviewSchema.safeParse(entry?.body);
    if (typeof entry?.id === 'string' && body.success) {
      return (pendingReview = { id: entry.id, body: body.data });
    }
  } catch { /* A storage failure does not prevent reviewing. */ }
  return (pendingReview = null);
}

function rememberPending(entry: PendingReview | null) {
  pendingReview = entry;
  try {
    if (entry) sessionStorage.setItem(pendingKey, JSON.stringify(entry));
    else sessionStorage.removeItem(pendingKey);
  } catch { /* In-memory retry is still available. */ }
}

class StudyApiError extends Error {
  constructor(readonly status: number) {
    super(`Study API: ${status}`);
  }
}

async function request<T>(path: string, body?: ReviewInput): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!res.ok) throw new StudyApiError(res.status);
  return res.json();
}

function sendReview(entry: PendingReview, onChanged: () => void) {
  if (reviewFlight?.entry === entry) return reviewFlight.result;
  const result = (async (): Promise<Outcome> => {
    try {
      const { review } = await request<{ review?: { version: number } }>(`/cards/${encodeURIComponent(entry.id)}/reviews`, entry.body);
      if (!Number.isInteger(review?.version)) throw new Error('Unconfirmed review');
      rememberPending(null);
      // Refreshing progress is independent of the committed review.
      void Promise.resolve().then(onChanged).catch(error => console.error('Could not refresh study progress', error));
      return 'success';
    } catch (error) {
      if (error instanceof StudyApiError) {
        if (error.status === 409) {
          rememberPending(null);
          return 'stale';
        }
        if ([400, 401, 403, 404, 405, 422].includes(error.status)) {
          rememberPending(null);
          return 'rejected';
        }
      }
      return 'retry';
    } finally {
      reviewFlight = undefined;
    }
  })();
  reviewFlight = { entry, result };
  return result;
}

function highlight(sentence: string, term: string) {
  const index = sentence.toLowerCase().indexOf(term.toLowerCase());
  if (!term || index === -1) return sentence;
  return <>{sentence.slice(0, index)}<mark className="rounded-xs bg-[var(--oe-accent-signal)]/20 px-1 py-0.5 font-semibold text-[var(--oe-ink-primary)]">{sentence.slice(index, index + term.length)}</mark>{sentence.slice(index + term.length)}</>;
}

function speak(text: string) {
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  } catch { /* Text remains usable without device speech. */ }
}

const secondary = 'inline-flex items-center gap-1.5 rounded border border-[var(--oe-border-strong)] bg-[var(--oe-bg-raised)] px-3 py-1.5 font-medium text-[var(--oe-ink-primary)] transition-colors hover:bg-[var(--oe-bg-hover)] disabled:opacity-50';
const primary = 'rounded bg-[var(--oe-accent-signal)] px-5 py-3 text-sm font-semibold text-[var(--oe-accent-signal-ink)] transition-colors hover:bg-[var(--oe-accent-signal-hover)] disabled:opacity-50';

export default function Review({ onChanged }: { onChanged: () => void }) {
  const [queue, setQueue] = useState<DueCard[]>([]);
  const [pending, setPending] = useState(readPending);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'sending' | 'pending' | 'error'>(() => pending ? 'pending' : 'loading');
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [notice, setNotice] = useState('');
  const answerId = useId();
  const mounted = useRef(false);
  const busy = useRef(false);
  const focusNext = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const card = queue[0];

  async function load(moveFocus = false, message = '') {
    if (busy.current) return;
    const entry = readPending();
    if (entry) {
      if (reviewFlight?.entry === entry) void submit(entry, moveFocus);
      else {
        setPending(entry);
        setPhase('pending');
      }
      return;
    }
    busy.current = true;
    focusNext.current = moveFocus;
    setPhase('loading');
    setRevealed(false);
    setNotice(message || 'Đang tải thẻ đến hạn…');
    try {
      const { cards } = await request<{ cards: DueCard[] }>('/cards/due');
      if (!Array.isArray(cards)) throw new Error('Missing due queue');
      if (!mounted.current) return;
      setQueue(cards);
      setNotice(message);
      setPhase('ready');
    } catch {
      if (!mounted.current) return;
      setNotice(`${message ? `${message} ` : ''}Không tải được thẻ. Hãy thử lại.`);
      setPhase('error');
    } finally {
      busy.current = false;
    }
  }

  async function submit(entry: PendingReview, moveFocus = true) {
    if (busy.current || readPending() !== entry) return;
    busy.current = true;
    focusNext.current = moveFocus;
    setPhase('sending');
    setNotice('Đang ghi lượt ôn…');
    const outcome = await sendReview(entry, onChanged);
    busy.current = false;
    if (!mounted.current) return;

    if (outcome === 'retry') {
      setPending(entry);
      setNotice('Mất kết nối hoặc chưa nhận được phản hồi.');
      setPhase('pending');
      return;
    }

    setPending(null);
    setRevealed(false);
    if (outcome === 'success') {
      setReviewed(value => value + 1);
      if (card?.id === entry.id) {
        setQueue(previous => previous.slice(1));
        setNotice('Đã ghi lượt ôn.');
        setPhase('ready');
      } else void load(moveFocus, 'Đã ghi lượt ôn.');
    } else {
      void load(moveFocus, outcome === 'stale'
        ? 'Thẻ đã thay đổi. Hàng đợi được tải lại.'
        : 'Máy chủ không chấp nhận lượt ôn này.');
    }
  }

  function rate(grade: Grade) {
    if (!card || phase !== 'ready' || !revealed || busy.current || readPending()) return;
    const entry = { id: card.id, body: { requestId: crypto.randomUUID(), version: card.version, grade } };
    rememberPending(entry);
    void submit(entry);
  }

  useEffect(() => {
    mounted.current = true;
    void load();
    // The mounted view loads once and can rejoin a POST started by a previous mount.
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (phase !== 'sending' && focusNext.current && heading.current) {
      focusNext.current = false;
      heading.current.focus();
    }
  }, [phase, card?.id]);

  useEffect(() => {
    if (revealed && phase === 'ready') answer.current?.focus();
  }, [revealed, phase]);

  useEffect(() => {
    if (!card || phase !== 'ready') return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]')) return;
      if (!revealed && event.code === 'Space') {
        if (event.target instanceof Element && event.target.closest('button, a')) return;
        event.preventDefault();
        setRevealed(true);
      } else if (revealed && /^[1-4]$/.test(event.key)) {
        event.preventDefault();
        rate(ratings[Number(event.key) - 1]!.grade);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const sending = phase === 'sending';
  const loading = phase === 'loading';
  const pendingLabel = ratings.find(rating => rating.grade === pending?.body.grade)?.label;
  const videoId = card?.videoId;
  const videoUrl = videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId) ? `https://www.youtube.com/watch?v=${videoId}` : null;
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

  return (
    <section data-study="review" data-study-lab="review" className="mx-auto max-w-3xl space-y-5" aria-busy={loading || sending}>
      <div className="oe-panel flex flex-wrap items-center justify-between gap-3 rounded-md px-5 py-3.5">
        <div>
          <h1 className="font-display text-lg font-bold text-[var(--oe-ink-primary)]">Ôn thẻ ghi nhớ</h1>
          <p data-study="review-count" className="text-xs text-[var(--oe-ink-muted)]">
            {phase === 'pending' ? 'Chờ xác nhận lượt ôn' : `Đã ôn ${reviewed} lượt trong phiên`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {phase === 'ready' && <span className="font-mono-tech text-sm font-semibold text-[var(--oe-accent-cobalt)]">Còn {queue.length} thẻ</span>}
          <button type="button" data-study="refresh-due" disabled={loading || sending || phase === 'pending'} onClick={() => void load(true)} className={`${secondary} text-xs`}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Tải lại hàng đợi
          </button>
        </div>
      </div>

      {card && (phase === 'ready' || sending) ? (
        <section data-study="review-card" data-card-id={card.id} className="oe-panel overflow-hidden rounded-md">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] px-5 py-3 text-xs text-[var(--oe-ink-muted)]">
            <span>Nguồn: <strong className="font-medium text-[var(--oe-ink-primary)]">{videoUrl ? 'YouTube' : card.lessonSlug ?? 'Thẻ từ vựng'}</strong></span>
            {canSpeak && <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={sending} onClick={() => speak(card.term)} className={secondary}>
                <Volume2 className="h-3.5 w-3.5 text-[var(--oe-accent-signal)]" aria-hidden="true" /> Phát âm từ
              </button>
              <button type="button" disabled={sending} onClick={() => speak(card.sentence)} className={secondary}>
                <Volume2 className="h-3.5 w-3.5 text-[var(--oe-accent-cobalt)]" aria-hidden="true" /> Nghe câu
              </button>
            </div>}
          </div>

          <div className="space-y-5 p-6 sm:p-8">
            <div className="space-y-3">
              <p className="font-mono-tech text-xs font-medium text-[var(--oe-accent-signal)]">Cụm từ cần nhớ</p>
              <h2 ref={heading} tabIndex={-1} data-study="review-term" lang="en" className="font-display break-words text-3xl font-bold tracking-tight text-[var(--oe-ink-primary)] sm:text-4xl">{card.term}</h2>
              <div className="space-y-1 rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-4">
                <p className="font-mono-tech text-[11px] text-[var(--oe-ink-muted)]">Ngữ cảnh gốc</p>
                <p lang="en" className="break-words text-base leading-relaxed text-[var(--oe-ink-primary)] sm:text-lg">“{highlight(card.sentence, card.term)}”</p>
              </div>
            </div>

            {!revealed && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button type="button" data-study="reveal-card" aria-controls={answerId} aria-expanded={false} disabled={sending} onClick={() => setRevealed(true)} className={primary}>Hiện đáp án</button>
                <span className="font-mono-tech text-xs text-[var(--oe-ink-muted)]">Phím tắt: Space để lật thẻ</span>
              </div>
            )}

            <div id={answerId} ref={answer} data-study="review-answer" tabIndex={-1} hidden={!revealed} className="space-y-5 border-t border-[var(--oe-border-grid)] pt-4">
              <div className="space-y-1.5 rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-4">
                <p className="font-mono-tech text-xs font-medium text-[var(--oe-accent-cobalt)]">Nghĩa tiếng Việt</p>
                <p className="break-words text-xl font-semibold text-[var(--oe-ink-primary)]">{card.meaning}</p>
                {videoUrl && <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-xs text-[var(--oe-accent-cobalt)] hover:underline">Mở video nguồn ↗</a>}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[var(--oe-ink-muted)]">
                  <span>Đánh giá mức độ nhớ</span><span className="font-mono-tech">Phím 1–4</span>
                </div>
                <div role="group" aria-label="Mức độ ghi nhớ" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {ratings.map(({ grade, label, hint, tone }, index) => (
                    <button key={grade} type="button" data-study="grade" data-grade={grade} disabled={sending} onClick={() => rate(grade)} className={`rounded border bg-[var(--oe-bg-raised)] px-3 py-3 text-left text-[var(--oe-ink-primary)] transition-colors disabled:opacity-50 ${tone}`}>
                      <span className="flex items-center justify-between">
                        <span lang="en" className="text-sm font-semibold">{label}</span>
                        <span className="font-mono-tech text-[11px] text-[var(--oe-ink-muted)]">[{index + 1}]</span>
                      </span>
                      <span className="mt-1 block font-mono-tech text-xs text-[var(--oe-ink-muted)]">{hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (loading || sending) ? (
        <div className="oe-panel flex justify-center rounded-md p-8 text-[var(--oe-accent-cobalt)]">
          <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        </div>
      ) : (
        <section className="oe-panel space-y-5 rounded-md p-8 text-center">
          <div className="mx-auto max-w-md space-y-2">
            {phase === 'ready' && <p className="font-mono-tech text-xs font-medium text-[var(--oe-accent-ok)]">Hàng đợi trống</p>}
            <h2 ref={heading} tabIndex={-1} className="font-display text-2xl font-bold text-[var(--oe-ink-primary)]">
              {phase === 'pending' ? 'Lượt ôn chưa được xác nhận' : phase === 'error' ? 'Chưa tải được hàng đợi' : reviewed ? 'Đã ôn hết hàng đợi này' : 'Không có thẻ đến hạn'}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--oe-ink-secondary)]">
              {phase === 'pending' ? `Lựa chọn “${pendingLabel}” đã được giữ lại. Thử lại sẽ không ghi thêm lượt ôn trùng.` : phase === 'error' ? 'Kiểm tra kết nối với máy chủ học tập rồi thử lại.' : 'Bạn có thể lưu thêm cụm từ từ Thư viện hoặc tải lại hàng đợi để kiểm tra thẻ đến hạn.'}
            </p>
          </div>
          {phase === 'pending' && pending && <button type="button" data-study="retry-review" className={primary} onClick={() => void submit(pending)}>Thử gửi lại lượt ôn</button>}
          {phase === 'error' && <button type="button" data-study="retry-due" className={primary} onClick={() => void load(true)}>Thử tải lại</button>}
        </section>
      )}
      <p role="status" data-study="review-status" className="text-sm text-[var(--oe-ink-muted)]">{notice}</p>
    </section>
  );
}

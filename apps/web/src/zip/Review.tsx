import { useEffect, useId, useRef, useState } from 'react';
import { Archive, Loader2, RotateCcw, Volume2 } from 'lucide-react';
import { VoicePicker, preparePronunciation, useReadingVoice } from './components/VoicePicker';
import { cardSourceUrlSchema, reviewSchema, type Grade, type ReviewInput } from '@orbit/contracts';

type DueCard = {
  id: string;
  term: string;
  sentence: string | null;
  meaning: string;
  phonetic: string | null;
  exampleEn: string | null;
  recallAt: string | null;
  lessonSlug: string | null;
  videoId: string | null;
  sourceUrl: string | null;
  version: number;
};

type PendingReview = { id: string; body: ReviewInput };
type Outcome = 'success' | 'stale' | 'rejected' | 'retry';

const pendingKey = 'orbit:pending-review:v1';
const archiveDays = [1, 3, 7, 14, 30, 90, 365];
const recallDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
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

async function request(path: string, init?: RequestInit) {
  const res = await fetch(`/api/v1${path}`, {
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
    ...init,
  });
  if (!res.ok) throw new StudyApiError(res.status);
  return res;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  return (await request(path, init)).json();
}

function jsonBody(method: 'POST' | 'PUT', body: ReviewInput | { version: number; days: number }): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

function refreshProgress(onChanged: () => void) {
  void Promise.resolve().then(onChanged).catch(error => console.error('Could not refresh study progress', error));
}

function sendReview(entry: PendingReview, onChanged: () => void) {
  if (reviewFlight?.entry === entry) return reviewFlight.result;
  const result = (async (): Promise<Outcome> => {
    try {
      const { review } = await requestJson<{ review?: { version: number } }>(`/cards/${encodeURIComponent(entry.id)}/reviews`, jsonBody('POST', entry.body));
      if (!Number.isInteger(review?.version)) throw new Error('Unconfirmed review');
      rememberPending(null);
      // Refreshing progress is independent of the committed review.
      refreshProgress(onChanged);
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

const secondary = 'inline-flex items-center gap-1.5 rounded border border-[var(--oe-border-strong)] bg-[var(--oe-bg-raised)] px-3 py-1.5 font-medium text-[var(--oe-ink-primary)] transition-colors hover:bg-[var(--oe-bg-hover)] disabled:opacity-50';
const primary = 'rounded bg-[var(--oe-accent-signal)] px-5 py-3 text-sm font-semibold text-[var(--oe-accent-signal-ink)] transition-colors hover:bg-[var(--oe-accent-signal-hover)] disabled:opacity-50';

export default function Review({ onChanged }: { onChanged: () => void }) {
  const [queue, setQueue] = useState<DueCard[]>([]);
  const [pending, setPending] = useState(readPending);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'sending' | 'pending' | 'error'>(() => pending ? 'pending' : 'loading');
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [notice, setNotice] = useState('');
  const [days, setDays] = useState(7);
  const [nextRecall, setNextRecall] = useState<{ at: string; checkAfter: number } | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archive, setArchive] = useState<{ phase: 'loading' | 'ready' | 'error'; cards: DueCard[] }>({ phase: 'loading', cards: [] });
  const [recallOperation, setRecallOperation] = useState<{ id: string; action: 'archive' | 'restore' } | null>(null);
  const answerId = useId();
  const archiveId = useId();
  const mounted = useRef(false);
  const busy = useRef(false);
  const archiveLoadId = useRef(0);
  const focusNext = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const card = queue[0];
  const nextCard = queue[1];
  const sentence = card?.sentence?.trim();
  const spokenSentence = sentence || card?.exampleEn?.trim();
  const nextSpokenSentence = nextCard?.sentence?.trim() || nextCard?.exampleEn?.trim();
  const reading = useReadingVoice({oneClick:true});
  useEffect(() => { reading.stop(); }, [card?.id]);
  useEffect(() => {
    if (card?.term && phase === 'ready') {
      return preparePronunciation(reading.voice, [card.term,spokenSentence,nextCard?.term,nextSpokenSentence]
        .filter((text): text is string => !!text));
    }
  }, [card?.id,card?.term,spokenSentence,nextCard?.id,nextCard?.term,nextSpokenSentence,phase,reading.voice]);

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
      const { cards, nextRecallAt, nextRecallInMs } = await requestJson<{
        cards: DueCard[]; nextRecallAt: string | null; nextRecallInMs: number | null;
      }>('/cards/due');
      if (!Array.isArray(cards)) throw new Error('Missing due queue');
      if (!mounted.current) return;
      setQueue(cards);
      setNextRecall(nextRecallAt && typeof nextRecallInMs === 'number'
        ? { at: nextRecallAt, checkAfter: performance.now() + nextRecallInMs } : null);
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

  async function loadArchive() {
    const loadId = ++archiveLoadId.current;
    setArchive(previous => ({ ...previous, phase: 'loading' }));
    try {
      const { cards } = await requestJson<{ cards: DueCard[] }>('/cards/recall');
      if (!Array.isArray(cards)) throw new Error('Missing archive list');
      if (mounted.current && archiveLoadId.current === loadId) setArchive({ phase: 'ready', cards });
    } catch {
      if (mounted.current && archiveLoadId.current === loadId) setArchive(previous => ({ ...previous, phase: 'error' }));
    }
  }

  async function changeRecall(target: DueCard, action: 'archive' | 'restore') {
    if (busy.current || readPending()) return;
    const archiving = action === 'archive';
    if (archiving && (phase !== 'ready' || !revealed || target.id !== card?.id)) return;
    busy.current = true;
    setRecallOperation({ id: target.id, action });
    setNotice(archiving ? 'Đang tạm lưu thẻ…' : 'Đang đưa thẻ về hàng đợi…');
    const path = `/cards/${encodeURIComponent(target.id)}/recall`;
    let message: string;
    try {
      if (archiving) {
        const { card: saved } = await requestJson<{ card?: DueCard }>(path, jsonBody('PUT', { version: target.version, days }));
        const date = Date.parse(saved?.recallAt ?? '');
        if (saved?.id !== target.id || !Number.isFinite(date)) throw new Error('Unconfirmed archive');
        message = `Đã ẩn thẻ đến ${recallDate.format(date)} (giờ Việt Nam).`;
      } else {
        const response = await request(`${path}/${target.version}`, { method: 'DELETE' });
        if (response.status !== 204) throw new Error('Unconfirmed restore');
        message = 'Đã đưa thẻ trở lại hàng đợi ôn.';
      }
      refreshProgress(onChanged);
    } catch (error) {
      message = error instanceof StudyApiError && error.status === 409
        ? 'Thẻ đã thay đổi. Đang tải lại dữ liệu.'
        : 'Chưa xác nhận được thay đổi. Đang tải lại dữ liệu để kiểm tra.';
    } finally {
      busy.current = false;
    }
    if (!mounted.current) return;
    setRecallOperation(null);
    if (archiveOpen) void loadArchive();
    void load(true, message);
  }

  useEffect(() => {
    mounted.current = true;
    void load();
    // The mounted view loads once and can rejoin a POST started by a previous mount.
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    // Don't flip or replace a card the learner is in the middle of reviewing.
    if (phase !== 'ready' || card || recallOperation) return;
    function recheck() {
      if (document.hidden || busy.current) return;
      if (archiveOpen) void loadArchive();
      void load();
      refreshProgress(onChanged);
    }
    // The short cap also catches OS clock changes and other tabs rescheduling a known recall.
    const timer = nextRecall ? window.setTimeout(recheck,
      Math.min(60_000, Math.max(0, nextRecall.checkAfter - performance.now()))) : undefined;
    window.addEventListener('focus', recheck);
    document.addEventListener('visibilitychange', recheck);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', recheck);
      document.removeEventListener('visibilitychange', recheck);
    };
  }, [phase, card, recallOperation, nextRecall, archiveOpen]);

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
    if (!card || phase !== 'ready' || recallOperation) return;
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
  const controlsLocked = loading || sending || phase === 'pending' || !!recallOperation;
  const pendingLabel = ratings.find(rating => rating.grade === pending?.body.grade)?.label;
  const videoId = card?.videoId;
  const videoUrl = videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId) ? `https://www.youtube.com/watch?v=${videoId}` : null;
  const source = cardSourceUrlSchema.safeParse(card?.sourceUrl);
  const sourceHref = source.success ? source.data : videoUrl;

  return (
    <section data-study="review" data-study-lab="review" className="mx-auto max-w-3xl space-y-5" aria-busy={loading || sending || !!recallOperation}>
      <div className="oe-panel flex flex-wrap items-center justify-between gap-3 rounded-md px-5 py-3.5">
        <div>
          <h1 className="font-display text-lg font-bold text-[var(--oe-ink-primary)]">Ôn thẻ ghi nhớ</h1>
          <p data-study="review-count" className="text-xs text-[var(--oe-ink-muted)]">
            {phase === 'pending' ? 'Chờ xác nhận lượt ôn' : `Đã ôn ${reviewed} lượt trong phiên`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <VoicePicker voice={reading.voice} onChange={reading.choose} />
          {phase === 'ready' && <span className="font-mono-tech text-sm font-semibold text-[var(--oe-accent-cobalt)]">Còn {queue.length} thẻ</span>}
          <button type="button" data-study="refresh-due" disabled={controlsLocked} onClick={() => void load(true)} className={`${secondary} text-xs`}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Tải lại hàng đợi
          </button>
          <button type="button" data-study="toggle-archive" aria-expanded={archiveOpen} aria-controls={archiveId} disabled={!!recallOperation} onClick={() => {
            setArchiveOpen(!archiveOpen);
            if (!archiveOpen) void loadArchive();
          }} className={`${secondary} text-xs`}>
            <Archive className="h-3.5 w-3.5" aria-hidden="true" /> Kho lưu tạm
          </button>
        </div>
      </div>

      {card && (phase === 'ready' || sending) ? (
        <section data-study="review-card" data-card-id={card.id} className="oe-panel overflow-hidden rounded-md">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] px-5 py-3 text-xs text-[var(--oe-ink-muted)]">
            <div className="flex flex-wrap items-center gap-2">
              <span>Nguồn: <strong className="font-medium text-[var(--oe-ink-primary)]">{source.success ? 'Liên kết đã lưu' : videoUrl ? 'YouTube' : card.lessonSlug ?? 'Thẻ từ vựng'}</strong></span>
              {card.recallAt && <span data-study="returned-recall" className="rounded border border-[var(--oe-accent-cobalt)]/50 px-2 py-0.5 font-medium text-[var(--oe-accent-cobalt)]">Quay lại từ kho lưu</span>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={controlsLocked || reading.pending} onClick={() => void reading.play(card.term)} className={secondary}>
                <Volume2 className="h-3.5 w-3.5 text-[var(--oe-accent-signal)]" aria-hidden="true" /> Phát âm từ
              </button>
              {spokenSentence && (sentence || revealed) && <button type="button" disabled={controlsLocked || reading.pending} onClick={() => void reading.play(spokenSentence)} className={secondary}>
                <Volume2 className="h-3.5 w-3.5 text-[var(--oe-accent-cobalt)]" aria-hidden="true" /> Nghe câu
              </button>}
            </div>
          </div>
          {reading.status && <div className="px-5 pt-3">
            <p role="status" className="text-xs text-[var(--oe-ink-muted)]">{reading.status}</p>
          </div>}

          <div className="space-y-5 p-6 sm:p-8">
            <div className="space-y-3">
              <p className="font-mono-tech text-xs font-medium text-[var(--oe-accent-signal)]">Cụm từ cần nhớ</p>
              <h2 ref={heading} tabIndex={-1} data-study="review-term" lang="en" className="font-display break-words text-3xl font-bold tracking-tight text-[var(--oe-ink-primary)] sm:text-4xl">{card.term}</h2>
              {sentence && <div data-study="review-context" className="space-y-1 rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-4">
                <p className="font-mono-tech text-[11px] text-[var(--oe-ink-muted)]">Ngữ cảnh gốc</p>
                <p lang="en" className="break-words text-base leading-relaxed text-[var(--oe-ink-primary)] sm:text-lg">{highlight(sentence, card.term)}</p>
              </div>}
            </div>

            {!revealed && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button type="button" data-study="reveal-card" aria-controls={answerId} aria-expanded={false} disabled={controlsLocked} onClick={() => setRevealed(true)} className={primary}>Hiện đáp án</button>
                <span className="font-mono-tech text-xs text-[var(--oe-ink-muted)]">Phím tắt: Space để lật thẻ</span>
              </div>
            )}

            <div id={answerId} ref={answer} data-study="review-answer" tabIndex={-1} hidden={!revealed} className="space-y-5 border-t border-[var(--oe-border-grid)] pt-4">
              <div className="space-y-1.5 rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-4">
                <p className="font-mono-tech text-xs font-medium text-[var(--oe-accent-cobalt)]">Nghĩa tiếng Việt</p>
                <p className="break-words text-xl font-semibold text-[var(--oe-ink-primary)]">{card.meaning}</p>
                {sourceHref && <a data-study="review-source" href={sourceHref} target="_blank" rel="noopener noreferrer" className="inline-block text-xs text-[var(--oe-accent-cobalt)] hover:underline">{source.success ? 'Mở liên kết nguồn ↗' : 'Mở video nguồn ↗'}</a>}
              </div>

              {revealed && (card.phonetic || card.exampleEn) && (
                <dl className="space-y-3 rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-4 text-sm text-[var(--oe-ink-primary)]">
                  {card.phonetic && <div>
                    <dt className="font-mono-tech text-xs text-[var(--oe-ink-muted)]">Phiên âm</dt>
                    <dd data-study="review-phonetic" lang="en" className="mt-1 break-words">{card.phonetic}</dd>
                  </div>}
                  {card.exampleEn && <div>
                    <dt className="font-mono-tech text-xs text-[var(--oe-ink-muted)]">Ví dụ tiếng Anh</dt>
                    <dd data-study="review-example" lang="en" className="mt-1 break-words">{highlight(card.exampleEn, card.term)}</dd>
                  </div>}
                </dl>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[var(--oe-ink-muted)]">
                  <span>Đánh giá mức độ nhớ</span><span className="font-mono-tech">Phím 1–4</span>
                </div>
                <div role="group" aria-label="Mức độ ghi nhớ" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {ratings.map(({ grade, label, hint, tone }, index) => (
                    <button key={grade} type="button" data-study="grade" data-grade={grade} disabled={controlsLocked} onClick={() => rate(grade)} className={`rounded border bg-[var(--oe-bg-raised)] px-3 py-3 text-left text-[var(--oe-ink-primary)] transition-colors disabled:opacity-50 ${tone}`}>
                      <span className="flex items-center justify-between">
                        <span lang="en" className="text-sm font-semibold">{label}</span>
                        <span className="font-mono-tech text-[11px] text-[var(--oe-ink-muted)]">[{index + 1}]</span>
                      </span>
                      <span className="mt-1 block font-mono-tech text-xs text-[var(--oe-ink-muted)]">{hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--oe-border-grid)] pt-4 text-xs">
                <label className="flex flex-wrap items-center gap-2 text-[var(--oe-ink-muted)]">
                  Nhắc ôn lại sau
                  <select data-study="archive-days" value={days} disabled={controlsLocked} onChange={event => setDays(Number(event.target.value))} className="rounded border border-[var(--oe-border-strong)] bg-[var(--oe-bg-inset)] px-2 py-1.5 text-[var(--oe-ink-primary)] disabled:opacity-50">
                    {archiveDays.map(value => <option key={value} value={value}>{value} ngày</option>)}
                  </select>
                </label>
                <button type="button" data-study="archive-card" disabled={controlsLocked} onClick={() => void changeRecall(card, 'archive')} className={secondary}>
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" /> {recallOperation?.action === 'archive' ? 'Đang ẩn…' : 'Tạm ẩn thẻ'}
                </button>
                <p className="basis-full text-[var(--oe-ink-muted)]">Thẻ không bị xoá. Đến hạn, thẻ sẽ trở lại để bạn thử nhớ trước khi lật. Tạm ẩn không tính là một lượt ôn.</p>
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
              {phase === 'pending' ? `Lựa chọn “${pendingLabel}” đã được giữ lại. Thử lại sẽ không ghi thêm lượt ôn trùng.` : phase === 'error' ? 'Kiểm tra kết nối với máy chủ học tập rồi thử lại.' : 'Bạn có thể lưu thêm cụm từ từ Nhặt từ hoặc Thư viện, hay tải lại hàng đợi để kiểm tra thẻ đến hạn.'}
            </p>
            {phase === 'ready' && nextRecall && <p data-study="next-recall" className="text-sm text-[var(--oe-ink-secondary)]">Thẻ tạm ẩn gần nhất quay lại lúc <time dateTime={nextRecall.at}>{recallDate.format(new Date(nextRecall.at))}</time> (giờ Việt Nam).</p>}
          </div>
          {phase === 'pending' && pending && <button type="button" data-study="retry-review" className={primary} onClick={() => void submit(pending)}>Thử gửi lại lượt ôn</button>}
          {phase === 'error' && <button type="button" data-study="retry-due" className={primary} onClick={() => void load(true)}>Thử tải lại</button>}
        </section>
      )}
      <p role="status" data-study="review-status" className="text-sm text-[var(--oe-ink-muted)]">{notice}</p>
      <section id={archiveId} data-study="archive-list" hidden={!archiveOpen} className="oe-panel space-y-3 rounded-md p-5">
        <h2 className="font-display text-lg font-bold text-[var(--oe-ink-primary)]">Thẻ đang tạm lưu</h2>
        {archive.phase === 'loading' ? <p role="status" className="text-sm text-[var(--oe-ink-muted)]">Đang tải kho lưu tạm…</p>
          : archive.phase === 'error' ? <div className="space-y-2 text-sm text-[var(--oe-ink-muted)]">
            <p role="status">Không tải được kho lưu tạm.</p>
            <button type="button" disabled={!!recallOperation} onClick={() => void loadArchive()} className={secondary}>Thử tải lại kho lưu</button>
          </div>
          : archive.cards.length === 0 ? <p role="status" className="text-sm text-[var(--oe-ink-muted)]">Không có thẻ đang tạm lưu.</p>
          : <ul className="divide-y divide-[var(--oe-border-grid)]">
            {archive.cards.map(item => {
              const recallAt = Date.parse(item.recallAt ?? '');
              return <li key={item.id} data-card-id={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 space-y-1">
                  <p lang="en" className="break-words font-semibold text-[var(--oe-ink-primary)]">{item.term}</p>
                  {item.recallAt && Number.isFinite(recallAt) && <p className="text-xs text-[var(--oe-ink-muted)]">Quay lại lúc <time dateTime={item.recallAt}>{recallDate.format(recallAt)}</time></p>}
                </div>
                <button type="button" data-study="restore-card" aria-label={`Khôi phục sớm: ${item.term}`} disabled={controlsLocked} onClick={() => void changeRecall(item, 'restore')} className={`${secondary} shrink-0 text-xs`}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> {recallOperation?.id === item.id && recallOperation.action === 'restore' ? 'Đang khôi phục…' : 'Khôi phục sớm'}
                </button>
              </li>;
            })}
          </ul>}
      </section>
    </section>
  );
}

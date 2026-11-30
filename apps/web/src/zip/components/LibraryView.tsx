import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Pause,
  Play,
  RotateCcw,
  Search,
} from 'lucide-react';
import { CefrLevel, Lesson, TranscriptLine } from '../types/orbit';
import { filterLessons, formatTimecode } from '../utils/studyLogic';
import { VoicePicker, useReadingVoice } from './VoicePicker';

interface LibraryViewProps {
  lessons: Lesson[];
  activeLessonId: string;
  onSelectLesson: (lessonId: string) => void;
  onSavePhrase: (input: {
    phrase: string;
    sentence: string;
    meaningVi: string;
    lessonId: string;
    lessonTitle: string;
    timestampSec: number;
  }) => Promise<void>;
  onComplete: () => Promise<void>;
  onGoToReview: () => void;
}

export function LibraryView({
  lessons,
  activeLessonId,
  onSelectLesson,
  onComplete,
  onSavePhrase,
  onGoToReview,
}: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'ALL' | CefrLevel>('ALL');

  const filteredLessons = useMemo(
    () => filterLessons(lessons, searchQuery, levelFilter),
    [lessons, searchQuery, levelFilter],
  );

  const activeLesson = useMemo(
    () => lessons.find((l) => l.id === activeLessonId) || lessons[0],
    [lessons, activeLessonId],
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<0.85 | 1 | 1.15>(1);
  const [voiceNote, setVoiceNote] = useState<string>('');
  const spokenLineIdRef = useRef<string | null>(null);
  const reading = useReadingVoice();

  const [selectedPhrase, setSelectedPhrase] = useState('');
  const [selectedSentence, setSelectedSentence] = useState('');
  const [selectedTimestamp, setSelectedTimestamp] = useState(0);
  const [meaningVi, setMeaningVi] = useState('');
  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [completion, setCompletion] = useState('');

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answerChecked, setAnswerChecked] = useState(false);

  useEffect(() => {
    reading.stop();
    setIsPlaying(false);
    setCurrentTimeSec(0);
    spokenLineIdRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    const firstHl = activeLesson.highlights[0];
    const line =
      activeLesson.transcript.find((t) => t.id === firstHl?.lineId) || activeLesson.transcript[0];
    if (firstHl && line) {
      setSelectedPhrase(firstHl.phrase);
      setSelectedSentence(line.text);
      setSelectedTimestamp(line.startSec);
      setMeaningVi(firstHl.suggestedMeaningVi);
    } else if (line) {
      setSelectedPhrase('');
      setSelectedSentence(line.text);
      setSelectedTimestamp(line.startSec);
      setMeaningVi('');
    }
    setSaveBanner(null);
    setSelectedOption(null);
    setAnswerChecked(false);
  }, [activeLesson]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setCurrentTimeSec((prev) => {
        const next = prev + 0.25 * playbackRate;
        if (next >= activeLesson.durationSec) {
          setIsPlaying(false);
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
          }
          return activeLesson.durationSec;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [isPlaying, playbackRate, activeLesson.durationSec]);

  const activeLine = useMemo(() => {
    return (
      activeLesson.transcript.find(
        (line) => currentTimeSec >= line.startSec && currentTimeSec <= line.endSec,
      ) || activeLesson.transcript[0]
    );
  }, [activeLesson.transcript, currentTimeSec]);

  useEffect(() => {
    if (!isPlaying || !activeLine) return;
    if (spokenLineIdRef.current === activeLine.id) return;
    spokenLineIdRef.current = activeLine.id;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(activeLine.text);
        utter.lang = 'en-US';
        const voice = speechSynthesis.getVoices().find(v => v.localService && /^en\b/i.test(v.lang));
        if (!voice) { setVoiceNote('Chưa có giọng tiếng Anh cục bộ.'); return; }
        utter.voice = voice;
        utter.rate = playbackRate;
        window.speechSynthesis.speak(utter);
        setVoiceNote('Đang phát bằng giọng đọc dự phòng của trình duyệt.');
      } catch {
        setVoiceNote('Trình duyệt không hỗ trợ phát giọng nói; vẫn chạy đồng hồ bản chép.');
      }
    } else {
      setVoiceNote('Trình duyệt không hỗ trợ Web Speech; chạy bộ đếm bản chép.');
    }
  }, [isPlaying, activeLine, playbackRate]);

  function togglePlay() {
    if (isPlaying) {
      setIsPlaying(false);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }
    if (currentTimeSec >= activeLesson.durationSec - 0.5) {
      setCurrentTimeSec(0);
    }
    spokenLineIdRef.current = null;
    setIsPlaying(true);
  }

  function seekTo(sec: number) {
    const clamped = Math.max(0, Math.min(activeLesson.durationSec, sec));
    spokenLineIdRef.current = null;
    setCurrentTimeSec(clamped);
  }

  function handleSelectHighlight(
    phrase: string,
    line: TranscriptLine,
    suggestedVi?: string,
    _usageVi?: string,
  ) {
    setSelectedPhrase(phrase);
    setSelectedSentence(line.text);
    setSelectedTimestamp(line.startSec);
    setMeaningVi(suggestedVi ?? '');
    setSaveBanner(null);
  }

  function handleTextSelectionInLine(line: TranscriptLine) {
    const selection = window.getSelection()?.toString().trim();
    if (!selection || selection.length < 2 || selection.length > 64) return;
    setSelectedPhrase(selection);
    setSelectedSentence(line.text);
    setSelectedTimestamp(line.startSec);
    setMeaningVi('');
    setSaveBanner(null);
  }

  async function handleSaveFlashcard(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPhrase.trim() || !meaningVi.trim() || saving) return;
    setSaving(true);
    try { await onSavePhrase({
      phrase: selectedPhrase.trim(),
      sentence: selectedSentence.trim(),
      meaningVi: meaningVi.trim(),
      lessonId: activeLesson.id,
      lessonTitle: activeLesson.title,
      timestampSec: selectedTimestamp,
    }); setSaveBanner(`Đã lưu “${selectedPhrase.trim()}” vào hàng đợi Ôn thẻ.`); }
    catch (error) { setSaveBanner((error as {status?:number}).status === 409 ? 'Thẻ này đã tồn tại.' : 'Chưa lưu được thẻ. Hãy thử lại.'); }
    finally { setSaving(false); }
  }

  function renderTranscriptText(line: TranscriptLine) {
    const lineHighlights = activeLesson.highlights.filter((h) => h.lineId === line.id);
    if (lineHighlights.length === 0) {
      return <span>{line.text}</span>;
    }

    let segments: Array<{ text: string; highlightId?: string }> = [{ text: line.text }];
    for (const hl of lineHighlights) {
      const nextSegments: Array<{ text: string; highlightId?: string }> = [];
      const lowerPhrase = hl.phrase.toLowerCase();
      for (const seg of segments) {
        if (seg.highlightId) {
          nextSegments.push(seg);
          continue;
        }
        const idx = seg.text.toLowerCase().indexOf(lowerPhrase);
        if (idx === -1) {
          nextSegments.push(seg);
          continue;
        }
        const before = seg.text.slice(0, idx);
        const match = seg.text.slice(idx, idx + hl.phrase.length);
        const after = seg.text.slice(idx + hl.phrase.length);
        if (before) nextSegments.push({ text: before });
        nextSegments.push({ text: match, highlightId: hl.id });
        if (after) nextSegments.push({ text: after });
      }
      segments = nextSegments;
    }

    return segments.map((seg, idx) => {
      if (!seg.highlightId) {
        return <span key={idx}>{seg.text}</span>;
      }
      const hl = lineHighlights.find((h) => h.id === seg.highlightId)!;
      const isSelected = selectedPhrase.toLowerCase() === hl.phrase.toLowerCase();
      return (
        <button
          key={hl.id}
          type="button"
          onClick={() =>
            handleSelectHighlight(hl.phrase, line, hl.suggestedMeaningVi, hl.usageNoteVi)
          }
          className={`px-1.5 py-0.5 rounded font-semibold underline decoration-2 underline-offset-4 transition-colors ${
            isSelected
              ? 'bg-[var(--oe-accent-signal)]/15 text-[var(--oe-accent-signal)] decoration-[var(--oe-accent-signal)]'
              : 'bg-[var(--oe-accent-cobalt)]/12 text-[var(--oe-accent-cobalt)] decoration-[var(--oe-accent-cobalt)]/70 hover:bg-[var(--oe-accent-cobalt)]/20'
          }`}
        >
          {seg.text}
        </button>
      );
    });
  }


  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Searchable compact B1/B2 lesson index */}
      <aside className="lg:col-span-4 oe-panel rounded-md overflow-hidden">
        <div className="p-4 border-b border-[var(--oe-border-grid)] space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-lg font-bold text-[var(--oe-ink-primary)]">
              Thư viện bài học
            </h1>
            <span className="font-mono-tech text-xs text-[var(--oe-ink-muted)]">
              {filteredLessons.length}/{lessons.length} bài
            </span>
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 text-[var(--oe-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="lesson-search" className="sr-only">
              Tìm bài học hoặc cụm từ
            </label>
            <input
              id="lesson-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bài học, cụm từ (vd: point out)..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--oe-bg-raised)] border border-[var(--oe-border-grid)] focus:border-[var(--oe-accent-cobalt)] rounded text-[var(--oe-ink-primary)] placeholder:text-[var(--oe-ink-muted)]"
            />
          </div>

          <div
            className="flex items-center gap-1 bg-[var(--oe-bg-inset)] p-1 rounded border border-[var(--oe-border-grid)]"
            role="group"
            aria-label="Lọc trình độ CEFR"
          >
            {(['ALL', 'B1', 'B2'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`flex-1 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                  levelFilter === lvl
                    ? 'bg-[var(--oe-bg-raised)] text-[var(--oe-ink-primary)] shadow-xs'
                    : 'text-[var(--oe-ink-muted)] hover:text-[var(--oe-ink-primary)]'
                }`}
              >
                {lvl === 'ALL' ? 'Tất cả' : lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[var(--oe-border-grid)]">
          {filteredLessons.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm text-[var(--oe-ink-secondary)]">
                Không tìm thấy bài học phù hợp.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setLevelFilter('ALL');
                }}
                className="text-xs font-medium text-[var(--oe-accent-cobalt)] hover:underline"
              >
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            filteredLessons.map((lesson) => {
              const selected = lesson.id === activeLesson.id;
              return (
                <button
                  key={lesson.id}
                  type="button"
                   data-lesson-slug={lesson.id}
                   onClick={() => onSelectLesson(lesson.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                    selected
                      ? 'bg-[var(--oe-bg-raised)]'
                      : 'hover:bg-[var(--oe-bg-hover)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-mono-tech text-[11px] text-[var(--oe-ink-muted)]">
                      <span
                        className={
                          selected
                            ? 'text-[var(--oe-accent-signal)] font-semibold'
                            : ''
                        }
                      >
                        {lesson.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{lesson.level}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimecode(lesson.durationSec)}</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-[var(--oe-ink-primary)] truncate">
                      {lesson.title}
                    </div>
                    <div className="text-xs text-[var(--oe-ink-muted)] truncate">
                      {lesson.topicVi}
                    </div>
                  </div>
                  {selected && (
                    <span className="font-mono-tech text-[11px] text-[var(--oe-accent-signal)] font-medium shrink-0 pt-0.5">
                      Đang mở
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right: Active lesson workstation */}
      <div className="lg:col-span-8 space-y-5">
        {/* Transport & metadata bay */}
        <section className="oe-panel rounded-md p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--oe-ink-muted)]">
                <span className="font-mono-tech text-[var(--oe-accent-cobalt)] font-medium">
                  {activeLesson.code}
                </span>
                <span className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true">·</span>
                  <span>Trình độ {activeLesson.level}</span>
                </span>
                <span className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true">·</span>
                  <span>{activeLesson.topicVi}</span>
                </span>
                <span className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true">·</span>
                  <span>Bản chép lời</span>
                </span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-[var(--oe-ink-primary)]">
                {activeLesson.title}
              </h2>
            </div>

            <VoicePicker voice={reading.voice} onChange={voice => {
              setIsPlaying(false);
              setVoiceNote('');
              reading.choose(voice);
            }} />
          </div>

          {/* Recessed OLED Field-recorder transport bar */}
          {reading.voice !== 'browser' ? <div className="oe-oled rounded p-4 space-y-3">
            <button type="button" disabled={reading.pending} onClick={() => void reading.play(activeLesson.transcriptText ?? activeLesson.transcript.map(line => line.text).join(' '))}
              className="rounded bg-[var(--oe-oled-accent)] px-3.5 py-2 text-xs font-semibold text-[#141517] disabled:opacity-50">{reading.voice.endsWith('Neural') ? 'Phát bài nghe Azure' : 'Phát bài nghe Kokoro'}</button>
            <p role="status" className="text-xs text-[var(--oe-oled-muted)]">{reading.status}</p>
            {reading.player}
          </div> : <div className="oe-oled rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Tạm dừng bài nghe' : 'Phát bài nghe'}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-[var(--oe-oled-accent)] text-[#141517] font-semibold text-xs rounded transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4" aria-hidden="true" />
                      Tạm dừng
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" aria-hidden="true" />
                      Phát
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => seekTo(0)}
                  aria-label="Phát lại từ đầu"
                  className="p-2 border border-[var(--oe-oled-border)] text-[var(--oe-oled-muted)] hover:text-[var(--oe-oled-ink)] rounded transition-colors"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>

                <span className="font-mono-tech text-sm text-[var(--oe-oled-ink)] ml-1">
                  {formatTimecode(currentTimeSec)} / {formatTimecode(activeLesson.durationSec)}
                </span>
              </div>

              <div className="flex items-center gap-1" role="group" aria-label="Tốc độ phát">
                {([0.85, 1, 1.15] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    className={`px-2 py-1 font-mono-tech text-xs rounded border transition-colors ${
                      playbackRate === rate
                        ? 'bg-[#252930] text-[var(--oe-oled-ice)] border-[var(--oe-oled-ice)]/60'
                        : 'text-[var(--oe-oled-muted)] border-[var(--oe-oled-border)] hover:text-[var(--oe-oled-ink)]'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="lesson-seek" className="sr-only">
                Thanh tua thời gian bài nghe
              </label>
              <input
                id="lesson-seek"
                type="range"
                min={0}
                max={activeLesson.durationSec}
                step={1}
                value={Math.floor(currentTimeSec)}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="w-full accent-[#ff7a45] cursor-pointer"
              />
            </div>

            <p className="text-[11px] text-[var(--oe-oled-muted)]">
              {voiceNote ||
                'Âm thanh sử dụng giọng tổng hợp dự phòng của trình duyệt (không phải bản thu phòng studio).'}
            </p>
          </div>}
        </section>

        {/* Transcript + Phrase Capture split */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Interactive transcript */}
          <div className="xl:col-span-7 oe-panel rounded-md p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--oe-border-grid)] pb-2.5">
              <h3 className="font-display text-base font-semibold text-[var(--oe-ink-primary)]">
                01. Bản chép (Transcript)
              </h3>
              <span className="text-xs text-[var(--oe-ink-muted)]">
                Bấm cụm từ gạch chân hoặc bôi đen văn bản
              </span>
            </div>

            <div className="space-y-2.5">
              {activeLesson.transcript.map((line) => {
                const isCurrent = activeLine?.id === line.id && currentTimeSec > 0;
                return (
                  <div
                    key={line.id}
                     onMouseUp={() => handleTextSelectionInLine(line)}
                     data-study="transcript-line"
                    className={`p-3.5 rounded border transition-colors ${
                      isCurrent
                        ? 'bg-[var(--oe-bg-raised)] border-[var(--oe-accent-signal)]'
                        : 'bg-[var(--oe-bg-raised)] border-[var(--oe-border-grid)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-[var(--oe-ink-secondary)]">
                        {line.speaker}
                      </span>
                      <button
                        type="button"
                        onClick={() => seekTo(line.startSec)}
                        className="font-mono-tech text-xs text-[var(--oe-accent-cobalt)] hover:underline"
                      >
                        {formatTimecode(line.startSec)}
                      </button>
                    </div>
                    <p className="text-[15px] leading-relaxed text-[var(--oe-ink-primary)]">
                      {renderTranscriptText(line)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Phrase capture inspector */}
          <form
            onSubmit={handleSaveFlashcard}
            className="xl:col-span-5 oe-panel rounded-md p-5 space-y-4"
          >
            <div className="border-b border-[var(--oe-border-grid)] pb-2.5">
              <h3 className="font-display text-base font-semibold text-[var(--oe-ink-primary)]">
                02. Lưu cụm từ theo ngữ cảnh
              </h3>
              <p className="text-xs text-[var(--oe-ink-muted)] mt-0.5">
                Xem trọn câu trước khi đưa vào hàng đợi Ôn thẻ.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="capture-phrase"
                className="block text-xs font-medium text-[var(--oe-ink-secondary)]"
              >
                Cụm từ tiếng Anh
              </label>
              <input
                id="capture-phrase"
                type="text"
                 required maxLength={120}
                value={selectedPhrase}
                onChange={(e) => setSelectedPhrase(e.target.value)}
                placeholder="Chọn từ bản chép hoặc nhập cụm từ..."
                className="w-full px-3 py-2 text-sm font-medium bg-[var(--oe-bg-raised)] border border-[var(--oe-border-grid)] focus:border-[var(--oe-accent-cobalt)] rounded text-[var(--oe-ink-primary)]"
              />
            </div>

            <div className="bg-[var(--oe-bg-inset)] border border-[var(--oe-border-grid)] rounded p-3 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[var(--oe-ink-muted)]">
                <span>Câu ngữ cảnh đầy đủ</span>
                <span className="font-mono-tech">{formatTimecode(selectedTimestamp)}</span>
              </div>
              <p className="text-sm text-[var(--oe-ink-primary)] leading-relaxed">
                {selectedSentence || 'Chưa chọn câu ngữ cảnh.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="capture-meaning"
                className="block text-xs font-medium text-[var(--oe-ink-secondary)]"
              >
                Nghĩa tiếng Việt
              </label>
              <input
                id="capture-meaning"
                type="text"
                 required maxLength={240}
                value={meaningVi}
                onChange={(e) => setMeaningVi(e.target.value)}
                placeholder="Nhập nghĩa ngắn gọn bằng tiếng Việt..."
                className="w-full px-3 py-2 text-sm bg-[var(--oe-bg-raised)] border border-[var(--oe-border-grid)] focus:border-[var(--oe-accent-cobalt)] rounded text-[var(--oe-ink-primary)]"
              />
            </div>

            <button
              type="submit"
              disabled={saving || !selectedPhrase.trim() || !meaningVi.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--oe-accent-signal)] hover:bg-[var(--oe-accent-signal-hover)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--oe-accent-signal-ink)] font-semibold text-sm rounded transition-colors"
            >
              <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
              Lưu thẻ ghi nhớ
            </button>

            {saveBanner && (
              <div
                role="status"
                className="p-3 rounded bg-[var(--oe-bg-raised)] border border-[var(--oe-accent-ok)]/50 text-xs text-[var(--oe-ink-primary)] flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[var(--oe-accent-ok)] shrink-0" aria-hidden="true" />
                  {saveBanner}
                </span>
                <button
                  type="button"
                  onClick={onGoToReview}
                  className="text-[var(--oe-accent-cobalt)] font-semibold hover:underline whitespace-nowrap shrink-0"
                >
                  Ôn thẻ ngay
                </button>
              </div>
            )}
          </form>
        </section>

        {/* 1 Comprehension question */}
        <section className="oe-panel rounded-md p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--oe-border-grid)] pb-2.5">
            <h3 className="font-display text-base font-semibold text-[var(--oe-ink-primary)]">
              03. Kiểm tra hiểu bài (1 câu)
            </h3>
            <span className="font-mono-tech text-xs text-[var(--oe-ink-muted)]">
              {activeLesson.level}
            </span>
          </div>

          <p className="text-sm font-medium text-[var(--oe-ink-primary)]">
            {activeLesson.question.prompt}
          </p>

          <div hidden={!activeLesson.question.options.length}
            className="space-y-2"
            role="radiogroup"
            aria-label={activeLesson.question.prompt}
          >
            {activeLesson.question.options.map((opt, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrect = idx === activeLesson.question.correctIndex;
              let stateStyle =
                'border-[var(--oe-border-grid)] bg-[var(--oe-bg-raised)] hover:border-[var(--oe-border-strong)]';
              if (answerChecked) {
                if (isCorrect) {
                  stateStyle = 'border-[var(--oe-accent-ok)] bg-[var(--oe-accent-ok)]/10';
                } else if (isSelected && !isCorrect) {
                  stateStyle = 'border-[var(--oe-accent-danger)] bg-[var(--oe-accent-danger)]/10';
                }
              } else if (isSelected) {
                stateStyle = 'border-[var(--oe-accent-cobalt)] bg-[var(--oe-bg-hover)]';
              }

              return (
                <label
                  key={idx}
                  className={`flex items-center gap-3 p-3 rounded border cursor-pointer transition-colors ${stateStyle}`}
                >
                  <input
                    type="radio"
                    name={`comp-${activeLesson.id}`}
                    checked={isSelected}
                    onChange={() => {
                      setSelectedOption(idx);
                      setAnswerChecked(false);
                    }}
                    className="accent-[#d1481d]"
                  />
                  <span className="text-sm text-[var(--oe-ink-primary)]">{opt}</span>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setAnswerChecked(true)}
              className="px-4 py-2 bg-[var(--oe-bg-raised)] hover:bg-[var(--oe-bg-hover)] disabled:opacity-45 disabled:cursor-not-allowed border border-[var(--oe-border-strong)] text-sm font-medium text-[var(--oe-ink-primary)] rounded transition-colors"
            >
              Xem đáp án
            </button>

            {answerChecked && (
              <p
                role="status"
                className={`text-xs font-medium ${
                  selectedOption === activeLesson.question.correctIndex
                    ? 'text-[var(--oe-accent-ok)]'
                    : 'text-[var(--oe-accent-warn)]'
                }`}
              >
                <span className="font-normal text-[var(--oe-ink-secondary)]">
                  {activeLesson.question.explanationVi}
                </span>
              </p>
            )}
          </div>
          <button className="oe-panel rounded px-4 py-2 text-sm" disabled={completion === 'Đang lưu…'} onClick={async () => {
            setCompletion('Đang lưu…');
            try { await onComplete(); setCompletion('Đã ghi vào nhật ký.'); }
            catch { setCompletion('Chưa lưu được. Hãy thử lại.'); }
          }}>Đánh dấu đã học</button>
          <p role="status">{completion}</p>
        </section>
      </div>
    </div>
  );
}

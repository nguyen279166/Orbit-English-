import { useEffect, useId, useRef, useState } from 'react';
import { writingPrompt } from '@orbit/contracts';
import { Mic, Play, Save, Square, Timer } from 'lucide-react';
import StudioFeedback from './StudioFeedback.js';
import { countWords, recordingUrl, sameWriting, timeLabel } from './studio-api.js';
import type { Recording } from './studio-api.js';
import { formatTimecode, useStudioRecording } from './studio-recording.js';
import { useStudioWriting } from './studio-writing.js';

const SPEAKING_PROMPTS = [
  {
    id: 'sp-1', level: 'B1', title: 'Code review follow-up',
    prompt: 'Explain in 45 seconds one technical issue you would point out in a pull request and suggest a practical trade-off.',
  },
  {
    id: 'sp-2', level: 'B2', title: 'Delay update',
    prompt: 'Give a calm 1-minute status update explaining why a delivery is pushed back by two days and how you will bridge the gap.',
  },
  {
    id: 'sp-3', level: 'B1', title: 'A small habit',
    prompt: 'Describe one habit that makes your day easier. Explain when you do it and give one concrete example.',
  },
  {
    id: 'sp-4', level: 'B2', title: 'Two options',
    prompt: 'Compare two ways to solve a problem at work or home. Recommend one and explain its main trade-off.',
  },
];

const smallButton = 'min-h-10 px-3 py-1.5 text-sm rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-raised)] text-[var(--oe-ink-primary)] disabled:opacity-45';

function AudioPlayer({src, kind, label, className}: {src: string; kind?: 'preview' | 'player'; label: string; className: string}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    audio.src = src;
    return () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, [src]);
  return (
    <>
      <audio ref={ref} controls preload="metadata" data-output={kind} aria-label={label} onError={() => setFailed(true)} className={className} />
      {failed && <p role="status" className="text-xs">Không phát được bản thu.</p>}
    </>
  );
}

export default function Studio({mode, retellPrompt}: {mode?: 'speak' | 'write'; retellPrompt?: string} = {}) {
  const writing = useStudioWriting();
  const retell = retellPrompt?.trim();
  const [selected,setSelected] = useState<'speak' | 'write'>('write');
  const speakingPanel = useRef<HTMLDivElement>(null);
  const [speakingActive, setSpeakingActive] = useState(false);
  const current = mode ?? selected;
  return (
    <div data-output="studio" className="oe-studio space-y-4">
      {!mode && <header className="space-y-2">
        <h1 className="oe-page-title">Studio</h1>
        <div className="oe-studio-switch" role="group" aria-label="Chọn kỹ năng luyện">
          <button type="button" aria-pressed={current === 'write'} disabled={current === 'speak' && speakingActive} onClick={() => {
            speakingPanel.current?.querySelectorAll('audio').forEach(audio => audio.pause());
            setSelected('write');
          }}>Viết</button>
          <button type="button" aria-pressed={current === 'speak'} onClick={() => setSelected('speak')}>Nói</button>
        </div>
        {current === 'speak' && speakingActive && <p className="text-sm text-[var(--oe-ink-secondary)]">Dừng lượt nói trước khi chuyển sang Viết.</p>}
      </header>}
      {writing.loadStatus !== 'ready' && (
        <div className="col-span-full flex flex-wrap items-center gap-2 text-xs text-[var(--oe-ink-secondary)]">
          <p role="status" data-output="load-status">{writing.loadStatus === 'loading' ? 'Đang tải dữ liệu…' : 'Không tải được dữ liệu từ máy chủ cục bộ.'}</p>
          {writing.loadStatus === 'error' && <button type="button" data-output="reload" className={smallButton} onClick={writing.reload}>Tải lại dữ liệu</button>}
        </div>
      )}
      {mode !== 'speak' && <div hidden={current !== 'write'}><WritingStudio writing={writing} guidedPrompt={mode === 'write' ? retell : undefined} /></div>}
      {mode !== 'write' && <div ref={speakingPanel} hidden={current !== 'speak'}><SpeakingStudio key={retell} retellPrompt={retell} recordings={writing.recordings} onActiveChange={setSpeakingActive} /></div>}
    </div>
  );
}

function SpeakingStudio({retellPrompt, recordings, onActiveChange}: {retellPrompt?: string; recordings?: Recording[]; onActiveChange: (active: boolean) => void}) {
  const prompts = retellPrompt
    ? [{id: 'retell', level: '', title: 'Lesson retell', prompt: retellPrompt}, ...SPEAKING_PROMPTS]
    : SPEAKING_PROMPTS;
  const [promptIndex, setPromptIndex] = useState(0);
  const activePrompt = prompts[promptIndex];
  const recording = useStudioRecording(recordings);
  const { recorderMode, phase, elapsedSec, signalLevel, pending, speakingTakes, attempts } = recording;
  const active = phase === 'recording' || phase === 'practice' || phase === 'asking';
  const complete = attempts.length === 2;
  const [savedPair, setSavedPair] = useState(['', '']);
  useEffect(() => {
    onActiveChange(phase !== 'idle' && phase !== 'preview');
    return () => onActiveChange(false);
  }, [phase,onActiveChange]);

  return (
      <section className="min-w-0 oe-panel rounded-md p-4 sm:p-6 space-y-4" aria-label="Luyện nói">
        <div className="flex items-center justify-between border-b border-[var(--oe-border-grid)] pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--oe-ink-primary)]">
              Luyện nói
            </h2>
            <p className="text-xs text-[var(--oe-ink-muted)]">
              Nói hai lượt cùng một đề. Thu âm hoặc chỉ bấm giờ, rồi tự đối chiếu.
            </p>
          </div>
          <span className="font-mono-tech text-xs text-[var(--oe-accent-cobalt)] font-medium">
            {activePrompt.level}
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chọn đề luyện nói">
            {prompts.map((sp, idx) => (
              <button
                key={sp.id}
                type="button"
                lang="en"
                aria-pressed={promptIndex === idx}
                disabled={phase !== 'idle' || attempts.length > 0}
                onClick={() => setPromptIndex(idx)}
                className={`px-2.5 py-1 text-xs rounded border transition-colors ${
                  promptIndex === idx
                    ? 'bg-[var(--oe-bg-raised)] text-[var(--oe-ink-primary)] border-[var(--oe-accent-signal)]'
                    : 'bg-[var(--oe-bg-inset)] text-[var(--oe-ink-muted)] border-[var(--oe-border-grid)] hover:text-[var(--oe-ink-primary)]'
                }`}
              >
                {sp.title}
              </button>
            ))}
          </div>
          <p lang="en" className="text-sm text-[var(--oe-ink-primary)] bg-[var(--oe-bg-raised)] border border-[var(--oe-border-grid)] rounded p-3 leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
            {activePrompt.prompt}
          </p>
        </div>

        <div className="space-y-2 text-xs text-[var(--oe-ink-secondary)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="status" className="font-medium">{complete ? 'Đã hoàn thành hai lượt' : attempts.length === 0 ? 'Lượt 1 · Nói thử' : 'Lượt 2 · Nói lại'}</p>
            {attempts.length > 0 && <button type="button" className={smallButton} disabled={phase !== 'idle'} onClick={recording.resetAttempts}>Bắt đầu cặp mới</button>}
          </div>
          {attempts.length > 0 && (
            <fieldset className="rounded border border-[var(--oe-border-grid)] p-3 space-y-1">
              <legend className="font-medium px-1">Tự kiểm tra trước lượt 2</legend>
              <p>Chọn một điểm muốn cải thiện; không cần đánh dấu hết.</p>
              <label className="block"><input type="checkbox" /> Nêu ý chính ngay từ đầu.</label>
              <label className="block"><input type="checkbox" /> Thêm một ví dụ hoặc chi tiết cụ thể.</label>
              <label className="block"><input type="checkbox" /> Nói chậm hơn và ngắt giữa các ý.</label>
            </fieldset>
          )}
        </div>

        <div className="flex items-center gap-1 bg-[var(--oe-bg-inset)] p-1 rounded border border-[var(--oe-border-grid)]" role="group" aria-label="Chọn chế độ luyện nói">
          <button
            type="button"
            disabled={phase !== 'idle'}
            aria-pressed={recorderMode === 'audio'}
            onClick={() => recording.setRecorderMode('audio')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded transition-colors ${
              recorderMode === 'audio'
                ? 'bg-[var(--oe-bg-raised)] text-[var(--oe-ink-primary)] shadow-xs'
                : 'text-[var(--oe-ink-muted)] hover:text-[var(--oe-ink-primary)]'
            }`}
          >
            <Mic className="w-3.5 h-3.5 text-[var(--oe-accent-signal)]" aria-hidden="true" />
            Thu âm micro
          </button>
          <button
            type="button"
            disabled={phase !== 'idle'}
            aria-pressed={recorderMode === 'timer-only'}
            onClick={() => recording.setRecorderMode('timer-only')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded transition-colors ${
              recorderMode === 'timer-only'
                ? 'bg-[var(--oe-bg-raised)] text-[var(--oe-ink-primary)] shadow-xs'
                : 'text-[var(--oe-ink-muted)] hover:text-[var(--oe-ink-primary)]'
            }`}
          >
            <Timer className="w-3.5 h-3.5 text-[var(--oe-accent-cobalt)]" aria-hidden="true" />
            Chỉ bấm giờ
          </button>
        </div>

        <div data-output="transport" data-mode={phase} className="oe-oled rounded p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span data-output="record-state" className="font-mono-tech text-xs text-[var(--oe-oled-muted)]">
              {{idle: 'CHẾ ĐỘ CHỜ', asking: 'XIN QUYỀN MIC', recording: 'ĐANG THU ÂM', practice: 'ĐANG BẤM GIỜ', stopping: 'ĐANG KẾT THÚC', preview: 'CHƯA LƯU'}[phase]}
            </span>
            <span data-output="timer" aria-label="Thời gian đã trôi qua" className="font-mono-tech text-2xl font-semibold text-[var(--oe-oled-ink)]">
              {formatTimecode(elapsedSec, true)}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[var(--oe-oled-muted)]">
              <span>Mức tín hiệu đầu vào</span>
              <span className="font-mono-tech">
                {signalLevel > 0 ? `${Math.round(signalLevel * 100)}%` : 'Không có tín hiệu'}
              </span>
            </div>
            <div
              className="grid grid-cols-16 gap-1 h-4 items-center"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={1}
              aria-valuenow={signalLevel}
              aria-label="Thanh đo mức tín hiệu âm thanh"
            >
              {Array.from({ length: 16 }).map((_, i) => {
                const threshold = (i + 1) / 16;
                const color = i > 12 ? 'bg-[#ff7a45]' : i > 9 ? 'bg-[#f1cc7a]' : 'bg-[#6ec4e8]';
                return (
                  <div key={i} className={`h-3 rounded-[2px] transition-colors ${signalLevel >= threshold ? color : 'bg-[#262a31]'}`} />
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {!active ? (
              <button
                type="button"
                data-output={recorderMode === 'audio' ? 'record' : 'practice-timer'}
                onClick={() => recording.startSession(activePrompt.title)}
                disabled={phase !== 'idle' || complete}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--oe-oled-accent)] text-[#141517] font-semibold text-xs rounded transition-opacity hover:opacity-90 disabled:opacity-45"
              >
                {recorderMode === 'audio' ? <Mic className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
                {recorderMode === 'audio' ? 'Bắt đầu thu' : 'Bắt đầu bấm giờ'}
              </button>
            ) : (
              <button
                type="button"
                data-output="stop"
                onClick={() => recording.stopSession()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#f28b82] text-[#141517] font-semibold text-xs rounded transition-opacity hover:opacity-90"
              >
                <Square className="w-4 h-4" aria-hidden="true" />
                {phase === 'asking' ? 'Hủy' : 'Dừng'}
              </button>
            )}

            {pending && (
              <>
                <button
                  type="button"
                  data-output="save-recording"
                  onClick={recording.saveRecording}
                  disabled={recording.saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#252930] hover:bg-[#313640] border border-[var(--oe-oled-border)] text-[var(--oe-oled-ink)] text-xs font-medium rounded transition-colors disabled:opacity-45"
                >
                  <Save className="w-3.5 h-3.5 text-[#7ed9b4]" aria-hidden="true" />
                  Lưu lượt luyện ({formatTimecode(pending.duration)})
                </button>
                <button type="button" data-output="keep-recording" disabled={recording.saving} className="text-xs text-[var(--oe-oled-ink)] underline disabled:opacity-45" onClick={recording.keepRecording}>
                  Giữ trong phiên
                </button>
                <button type="button" data-output="discard-recording" disabled={recording.saving} className="text-xs text-[var(--oe-oled-ink)] underline" onClick={recording.discardRecording}>
                  Bỏ bản thu
                </button>
              </>
            )}
          </div>

          {pending && (
            <div data-output="pending-recording" className="pt-2 border-t border-[var(--oe-oled-border)]">
              <div className="text-xs text-[var(--oe-oled-muted)] mb-1.5">Nghe lại bản thu tạm thời:</div>
              <AudioPlayer kind="preview" label="Nghe bản thu chưa lưu" src={pending.url} className="w-full h-9" />
              <label className="block text-xs text-[var(--oe-oled-muted)] mt-2">
                Tên bản thu
                <input type="text" data-output="recording-label" maxLength={100} disabled={recording.saving} value={recording.label} onChange={e => recording.setLabel(e.target.value)} className="block w-full mt-1 p-1 border border-[var(--oe-oled-border)] rounded text-[var(--oe-oled-ink)]" />
              </label>
            </div>
          )}

          {recording.micStatus && (
            <p role="status" data-output="recording-status" className="text-xs text-[#f1cc7a]">{recording.micStatus}</p>
          )}
        </div>

        <section aria-label="Đối chiếu hai lượt trong phiên" className="space-y-2 text-xs text-[var(--oe-ink-secondary)]">
          <h2 className="font-medium">Đối chiếu hai lượt trong phiên</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[0, 1].map(index => {
              const attempt = attempts[index];
              const label = `Lượt ${index + 1}`;
              const savedTake = attempt?.kind === 'saved' && speakingTakes.find(take => take.id === attempt.recordingId);
              const src = attempt?.kind === 'local' ? attempt.url : savedTake ? recordingUrl(savedTake.id) : undefined;
              return (
                <div key={index} className="min-w-0 rounded border border-[var(--oe-border-grid)] p-2 space-y-1">
                  <h3 className="font-medium">{label}</h3>
                  <p>{attempt ? `${formatTimecode(attempt.duration, true)} · ${attempt.kind === 'timer' ? 'Chỉ bấm giờ' : attempt.kind === 'local' ? 'Chỉ trong phiên' : savedTake ? 'Đã lưu' : 'Bản thu không còn trong danh sách'}` : 'Chưa hoàn thành'}</p>
                  {src && <AudioPlayer key={src} src={src} label={`Nghe ${label.toLowerCase()} trong phiên`} className="w-full h-8" />}
                </div>
              );
            })}
          </div>
          {complete && <p>Khi nghe lại hoặc nhớ lại hai lượt, ý nào rõ hơn? Bạn muốn thử thay đổi gì lần tới?</p>}
        </section>

        <div className="space-y-2">
          <div className="text-xs font-medium text-[var(--oe-ink-secondary)]">Bản đã lưu ({speakingTakes.length})</div>
          <ul data-output="recordings" className="divide-y divide-[var(--oe-border-grid)] border border-[var(--oe-border-grid)] rounded bg-[var(--oe-bg-raised)]">
            {speakingTakes.map(take => (
              <li key={take.id} data-output="recording-row" className="p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--oe-ink-primary)] truncate">{take.label}</span>
                  <button type="button" data-output="delete-recording" aria-label={`Xóa: ${take.label}`} disabled={recording.deleting.includes(take.id)} onClick={() => recording.deleteRecording(take)} className={smallButton}>Xóa</button>
                </div>
                <div className="text-[11px] text-[var(--oe-ink-muted)]">Có âm thanh · {timeLabel(take.createdAt)}</div>
                {recording.playback === take.id ? (
                  <div data-output="playback">
                    <AudioPlayer kind="player" label={`Nghe: ${take.label}`} src={recordingUrl(take.id)} className="w-full h-8" />
                    <button type="button" data-output="close-playback" onClick={() => recording.setPlayback(undefined)} className={smallButton}>Đóng trình nghe</button>
                  </div>
                ) : (
                  <button type="button" data-output="play-recording" aria-label={`Nghe: ${take.label}`} disabled={recording.deleting.includes(take.id)} onClick={() => recording.setPlayback(take.id)} className={smallButton}>Nghe</button>
                )}
              </li>
            ))}
          </ul>
          {speakingTakes.length >= 2 && (
            <details className="text-xs text-[var(--oe-ink-secondary)]">
              <summary className="cursor-pointer">Đối chiếu hai bản đã lưu</summary>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {savedPair.map((id, index) => {
                  const selected = speakingTakes.find(take => take.id === id);
                  return (
                    <div key={index} className="min-w-0 space-y-1">
                      <label className="block">Bản để đối chiếu {index + 1}
                        <select value={selected?.id ?? ''} onChange={e => {
                          const value = e.target.value;
                          setSavedPair(pair => pair.map((item, i) => i === index ? value : item));
                        }} className={`${smallButton} block w-full mt-1`}>
                          <option value="">Chọn bản thu</option>
                          {speakingTakes.map(take => <option key={take.id} value={take.id} disabled={take.id === savedPair[1 - index]}>{take.label} · {timeLabel(take.createdAt)}</option>)}
                        </select>
                      </label>
                      {selected && <AudioPlayer key={id} src={recordingUrl(id)} label={`Nghe bản đối chiếu ${index + 1}`} className="w-full h-8" />}
                    </div>
                  );
                })}
              </div>
            </details>
          )}
        </div>
      </section>
  );
}

function WritingStudio({writing, guidedPrompt}: {writing: ReturnType<typeof useStudioWriting>; guidedPrompt?:string}) {
  const editor = useRef<HTMLTextAreaElement>(null);
  const editorId = useId();
  const { text: draftText, prompt, revisions, base, conflict } = writing;
  const revisionIndex = revisions.findIndex(item => item.id === writing.selectedRevision);
  const latestRevision = revisions[revisionIndex];
  const saved = Boolean(base && sameWriting(base,writing) && !conflict && !writing.savingDraft);
  const wordCount = countWords(draftText);

  return (
      <section className="min-w-0 oe-panel rounded-md p-4 sm:p-6 space-y-4" aria-label="Luyện viết">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--oe-border-grid)] pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--oe-ink-primary)]">Luyện viết</h2>
          </div>

          <div className="flex items-center gap-3 font-mono-tech text-xs">
            <span data-output="word-count" className="text-[var(--oe-ink-secondary)]">{wordCount} từ</span>
            <span aria-hidden="true" className="text-[var(--oe-border-strong)]">|</span>
            <span role="status" data-output="draft-status" className={`${saved ? 'text-[var(--oe-accent-ok)]' : 'text-[var(--oe-accent-warn)]'} font-medium`}>
              {writing.draftStatus}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-[var(--oe-ink-secondary)]">Đề bài
            <textarea data-output="writing-prompt" spellCheck={false} rows={3} maxLength={2000} disabled={writing.loadStatus === 'loading'} value={prompt}
              onChange={e => writing.changePrompt(e.target.value)} placeholder="Dán đề bài, hoặc để trống để viết tự do."
              className="mt-1 block w-full resize-y rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-3 text-sm" />
          </label>
          <div className="flex flex-wrap gap-2">
            {guidedPrompt && <button type="button" disabled={writing.loadStatus === 'loading'} className={smallButton} onClick={() => {
              const task = `In 3–5 sentences, ${guidedPrompt.replace(/^In 60–90 seconds, /,'')}`;
              if (draftText.trim() && prompt !== task && !window.confirm('Đổi đề cho bản nháp hiện tại? Nội dung đã viết không bị xóa.')) return;
              writing.changePrompt(task);
            }}>Dùng đề từ bài nghe</button>}
            <button type="button" disabled={writing.loadStatus === 'loading'} onClick={() => writing.changePrompt(writingPrompt.prompt)} className={smallButton}>Dùng đề mẫu</button>
            <button type="button" disabled={writing.loadStatus === 'loading'} onClick={() => writing.changePrompt('')} className={smallButton}>Viết tự do</button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col space-y-2">
            <label htmlFor={editorId} className="text-xs font-medium text-[var(--oe-ink-secondary)]">Bản thảo hiện tại</label>
            <textarea
              ref={editor}
              id={editorId}
              data-output="draft"
              lang="en"
              spellCheck
              rows={9}
              maxLength={12000}
              disabled={writing.loadStatus === 'loading'}
              value={draftText}
              onChange={e => writing.changeDraft(e.target.value)}
              placeholder="Write your draft in English…"
              className="w-full flex-1 p-3 text-base leading-relaxed bg-[var(--oe-bg-raised)] border border-[var(--oe-border-grid)] focus:border-[var(--oe-accent-cobalt)] rounded text-[var(--oe-ink-primary)] resize-y"
            />
            <div className="flex flex-wrap gap-2 items-center justify-between pt-1">
              {!saved && base && !conflict && (
                <button type="button" data-output="save-draft" onClick={writing.saveDraft} disabled={writing.savingDraft || sameWriting(base,writing)} className={smallButton}>Lưu nháp ngay</button>
              )}
              <button
                type="button"
                data-output="save-revision"
                onClick={writing.saveRevision}
                disabled={!base || !draftText.trim() || writing.savingRevision}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--oe-accent-signal)] hover:bg-[var(--oe-accent-signal-hover)] disabled:opacity-45 text-[var(--oe-accent-signal-ink)] font-semibold text-xs rounded transition-colors"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                Lưu phiên bản mới
              </button>
            </div>
            <p role="status" data-output="revision-status" className="text-xs text-[var(--oe-ink-muted)]">{writing.revisionStatus}</p>
          </div>

          {latestRevision && <details className="space-y-2 min-w-0 border-t border-[var(--oe-border-grid)]">
            <summary className="py-3 text-sm font-semibold">Đối chiếu bản đã lưu</summary>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--oe-ink-secondary)]">Bản sửa trước</span>
              {latestRevision && (
                <span className="font-mono-tech text-[var(--oe-ink-muted)]">{countWords(latestRevision.text)} từ · {timeLabel(latestRevision.createdAt)}</span>
              )}
            </div>
            {revisions.length > 1 && (
              <select data-output="revisions" aria-label="Chọn bản sửa để đối chiếu" value={writing.selectedRevision} onChange={e => writing.setSelectedRevision(e.target.value)} className={`${smallButton} w-full`}>
                {revisions.map((revision, index) => <option key={revision.id} value={revision.id}>{index === 0 ? 'Mới nhất' : `Bản sửa thứ ${index + 1}`} · {timeLabel(revision.createdAt)}</option>)}
              </select>
            )}
            <div className="flex-1 p-3 bg-[var(--oe-bg-inset)] border border-[var(--oe-border-grid)] rounded text-sm text-[var(--oe-ink-secondary)] leading-relaxed">
              {latestRevision ? (
                <>
                  <div className="font-mono-tech text-[11px] text-[var(--oe-accent-cobalt)] font-medium mb-2">{revisionIndex === 0 ? 'BẢN MỚI NHẤT' : `BẢN SỬA THỨ ${revisionIndex + 1}`}</div>
                  <p data-output="revision-prompt" className="mb-2 whitespace-pre-wrap [overflow-wrap:anywhere]"><strong>Đề bài: </strong>{latestRevision.prompt.trim() ? latestRevision.prompt : 'Viết tự do'}</p>
                  <p data-output="revision-text" lang="en" tabIndex={0} className="whitespace-pre-wrap [overflow-wrap:anywhere]">{latestRevision.text}</p>
                </>
              ) : (
                <p data-output="revision-text" className="text-[var(--oe-ink-muted)]">Chưa có bản sửa trước nào được lưu.</p>
              )}
            </div>
          </details>}
        </div>
        {conflict && (
          <section data-output="conflict" aria-label="Xử lý xung đột bản nháp" className="bg-[var(--oe-bg-inset)] border border-[var(--oe-border-grid)] rounded p-3 space-y-2 text-sm text-[var(--oe-ink-secondary)]">
            <p role="status" data-output="conflict-status">{writing.conflictStatus || (conflict.draft
              ? `Có một bản nháp khác trên máy chủ (phiên bản ${conflict.draft.version}). Nội dung đang viết vẫn ở trên.`
              : 'Bản nháp đã thay đổi ở nơi khác. Hãy tải bản máy chủ để đối chiếu.')}</p>
            {conflict.draft && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]"><strong>Đề trên máy chủ: </strong>{conflict.draft.prompt.trim() ? conflict.draft.prompt : 'Viết tự do'}</p>}
            <pre data-output="server-draft" lang="en" tabIndex={0} aria-label="Bản nháp trên máy chủ" className="whitespace-pre-wrap [overflow-wrap:anywhere]">{conflict.draft ? conflict.draft.text || '(Bản nháp trống)' : 'Chưa tải được nội dung.'}</pre>
            <div className="flex flex-wrap gap-2">
              <button type="button" data-output="refresh-conflict" disabled={writing.refreshing} onClick={writing.refreshConflict} className={smallButton}>Tải bản trên máy chủ</button>
              <button type="button" data-output="use-server-draft" disabled={!conflict.draft || writing.refreshing} onClick={() => { writing.resolveConflict(true); editor.current?.focus(); }} className={smallButton}>Dùng bản máy chủ</button>
              <button type="button" data-output="keep-local-draft" disabled={!conflict.draft || writing.refreshing} onClick={() => { writing.resolveConflict(false); editor.current?.focus(); }} className={smallButton}>Lưu nội dung đang viết</button>
            </div>
          </section>
        )}
        <details className="text-xs text-[var(--oe-ink-secondary)]">
          <summary className="cursor-pointer">Tự kiểm tra trước khi lưu bản sửa</summary>
          <div className="mt-2 space-y-1">
            <label className="block"><input type="checkbox" /> Có một ý chính rõ ràng.</label>
            <label className="block"><input type="checkbox" /> Có ví dụ cụ thể hỗ trợ ý chính.</label>
            <label className="block"><input type="checkbox" /> Đã đọc lại và kiểm tra thì, dấu câu.</label>
          </div>
        </details>
        <StudioFeedback text={draftText} prompt={prompt} loadingDraft={writing.loadStatus === 'loading'} />
      </section>
  );
}

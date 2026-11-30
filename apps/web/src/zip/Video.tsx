import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { AlertTriangle, BookmarkPlus, FileAudio, Pause, Play, Sparkles, Upload, Video as VideoIcon, Volume2 } from 'lucide-react';
import { embedUrl, findActiveCue, formatTime, maxTranscriptBytes, parseTranscript, parseYouTubeLink, rowsPerPage } from './video-transcript';
import type { Cue, SubtitleFormat } from './video-transcript';

const modes = [
  ['youtube', 'YouTube'],
  ['local-media', 'File máy'],
  ['read-along', 'Đọc mẫu'],
] as const;
type Mode = typeof modes[number][0];
type Notice = { text: string; error?: boolean };
type Selection = { index: number; term: string };

const emptyDraft = { term: '', meaning: '', phonetic: '', exampleEn: '', sentence: '', index: -1 };
const field = 'min-w-0 px-3 py-2 text-xs bg-[var(--oe-bg-raised)] border border-[var(--oe-border-grid)] rounded text-[var(--oe-ink-primary)]';
const primary = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-[var(--oe-accent-signal)] hover:bg-[var(--oe-accent-signal-hover)] disabled:opacity-50 text-[var(--oe-accent-signal-ink)] text-xs font-semibold whitespace-nowrap transition-colors';
const secondary = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[var(--oe-border-strong)] bg-[var(--oe-bg-raised)] hover:bg-[var(--oe-bg-hover)] disabled:opacity-50 text-xs font-medium text-[var(--oe-ink-primary)] transition-colors';
const muted = 'text-[11px] text-[var(--oe-ink-muted)]';

function Status({ name, notice }: { name: string; notice?: Notice }) {
  return <p data-video={name} role="status" className={`text-xs ${notice?.error ? 'text-[var(--oe-accent-warn)]' : 'text-[var(--oe-ink-secondary)]'}`}>
    {notice?.error && <AlertTriangle className="inline mr-1 w-3.5 h-3.5" aria-hidden="true" />}
    {notice?.text}
  </p>;
}

export default function Video({ onStudyChanged }: { onStudyChanged?: () => void | Promise<void> } = {}) {
  const [mode, setMode] = useState<Mode>('youtube');
  const [url, setUrl] = useState('');
  const [videoId, setVideoId] = useState<string | null>(null);
  const [player, setPlayer] = useState<{ src: string; version: number }>();
  const [linkNotice, setLinkNotice] = useState<Notice>();
  const [paste, setPaste] = useState('');
  const [cues, setCues] = useState<Cue[]>([]);
  const [visibleCount, setVisibleCount] = useState(rowsPerPage);
  const [importNotice, setImportNotice] = useState<Notice>();
  const [draft, setDraft] = useState(emptyDraft);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [saveNotice, setSaveNotice] = useState<Notice>();
  const [saving, setSaving] = useState(false);
  const [onlineLookup, setOnlineLookup] = useState(false);
  const [lookupNotice, setLookupNotice] = useState<Notice>();
  const [autoScroll, setAutoScroll] = useState(true);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [time, setTime] = useState(0);
  const [media, setMedia] = useState<{ url: string; name: string; audio: boolean }>();
  const [mediaPlaying, setMediaPlaying] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [reading, setReading] = useState(false);
  const [readRate, setReadRate] = useState(1);
  const [readNotice, setReadNotice] = useState<Notice>();
  const listRef = useRef<HTMLOListElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<HTMLInputElement>(null);
  const meaningRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const importVersion = useRef(0);
  const request = useRef<AbortController | null>(null);
  const focusRow = useRef<number | null>(null);

  const activeCue = cues[activeIndex];
  const sourceCue = cues[draft.index];

  useEffect(() => {
    const term = draft.term.trim();
    const index = draft.index;
    setLookupNotice(undefined);
    if (!term || term.length > 120 || !/^[a-z]+(?:[ ’'-][a-z]+)*$/i.test(term.replace(/\s+/g, ' '))) return;
    const abort = new AbortController();
    const timer = window.setTimeout(async () => {
      setLookupNotice({text:'Đang tra từ…'});
      try {
        const res = await fetch('/api/v1/video/lookup', {
          method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({term,online:onlineLookup}),
          signal:AbortSignal.any([abort.signal,AbortSignal.timeout(6000)]),
        });
        if (!res.ok) throw new Error('Lookup failed');
        const details = await res.json() as Pick<typeof emptyDraft,'meaning'|'phonetic'|'exampleEn'> & {source:string};
        if (abort.signal.aborted) return;
        setDraft(current => current.term.trim() === term && current.index === index ? {
          ...current, meaning:current.meaning || details.meaning, phonetic:current.phonetic || details.phonetic,
          exampleEn:current.exampleEn || details.exampleEn,
        } : current);
        setLookupNotice({text: details.source === 'none' ? 'Không tìm thấy. Bạn có thể nhập tay hoặc bật tra online.' :
          `${details.source === 'local' ? 'Từ điển cục bộ' : 'Gợi ý từ dịch vụ online'}. Kiểm tra theo ngữ cảnh và điền phần còn thiếu.`});
      } catch {
        if (!abort.signal.aborted) setLookupNotice({text:'Chưa tra được từ. Bạn vẫn có thể nhập tay.',error:true});
      }
    }, 300);
    return () => { window.clearTimeout(timer); abort.abort(); };
  }, [draft.term, draft.index, onlineLookup]);

  useEffect(() => () => {
    importVersion.current++;
    request.current?.abort();
    if (utteranceRef.current) {
      utteranceRef.current = null;
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    if (media) return () => URL.revokeObjectURL(media.url);
  }, [media]);

  useEffect(() => {
    function readSelection() {
      const selected = document.getSelection();
      const cueOf = (node: Node) => (node instanceof Element ? node : node.parentElement)?.closest('[data-cue-text]');
      if (!selected?.rangeCount || selected.isCollapsed) return setSelection(null);
      const range = selected.getRangeAt(0);
      const cue = cueOf(range.startContainer);
      const term = selected.toString().replace(/\s+/g, ' ').trim();
      if (!cue || !(listRef.current?.contains(cue) || captionRef.current?.contains(cue)) || cueOf(range.endContainer) !== cue || !term) {
        setSelection(null);
      } else {
        setSelection({ index: Number(cue.getAttribute('data-cue-text')), term });
      }
    }
    document.addEventListener('selectionchange', readSelection);
    return () => document.removeEventListener('selectionchange', readSelection);
  }, []);

  useEffect(() => {
    if (autoScroll && activeIndex >= visibleCount) setVisibleCount(Math.ceil((activeIndex + 1) / rowsPerPage) * rowsPerPage);
    const list = listRef.current;
    if (!list) return;
    if (focusRow.current !== null) {
      list.children[focusRow.current]?.querySelector('button')?.focus();
      focusRow.current = null;
      return;
    }
    const row = list.children[activeIndex] as HTMLElement | undefined;
    if (!autoScroll || !row) return;
    if (row.offsetTop < list.scrollTop || row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = Math.max(0, row.offsetTop - list.clientHeight * 0.28);
    }
  }, [activeIndex, autoScroll, visibleCount]);

  function stopReading() {
    if (utteranceRef.current) {
      utteranceRef.current = null;
      window.speechSynthesis.cancel();
    }
    setReading(false);
  }

  function startReading(index = Math.max(0, activeIndex)) {
    stopReading();
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      setReadNotice({ text: 'Trình duyệt này không hỗ trợ đọc văn bản.', error: true });
      return;
    }
    setReadNotice(undefined);
    setReading(true);
    function speak(row: number) {
      const cue = cues[row];
      if (!cue) {
        utteranceRef.current = null;
        setReading(false);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(cue.text);
      utterance.lang = 'en-US';
      utterance.rate = readRate;
      // Only use an on-device voice; don't send imported transcripts to remote voices.
      const voice = window.speechSynthesis.getVoices().find(item => item.localService && /^en(?:-|$)/i.test(item.lang));
      if (!voice) {
        utteranceRef.current = null;
        setReading(false);
        setReadNotice({ text: 'Không tìm thấy giọng tiếng Anh trên thiết bị.', error: true });
        return;
      }
      utterance.voice = voice;
      utteranceRef.current = utterance;
      setActiveIndex(row);
      setTime(cue.start ?? 0);
      utterance.onend = () => { if (utteranceRef.current === utterance) speak(row + 1); };
      utterance.onerror = () => {
        if (utteranceRef.current !== utterance) return;
        utteranceRef.current = null;
        setReading(false);
        setReadNotice({ text: 'Không phát được giọng đọc trên thiết bị.', error: true });
      };
      window.speechSynthesis.speak(utterance);
    }
    speak(index);
  }

  function changeMode(next: Mode) {
    if (request.current || next === mode) return;
    stopReading();
    setMode(next);
    setMediaPlaying(false);
    setActiveIndex(-1);
    setTime(0);
  }

  function setTranscript(next: Cue[]) {
    stopReading();
    setCues(next);
    setVisibleCount(rowsPerPage);
    setActiveIndex(-1);
    setSelection(null);
    setDraft(emptyDraft);
    setSaveNotice(undefined);
    if (listRef.current) listRef.current.scrollTop = 0;
  }

  function openPlayer(id: string, start?: number) {
    setPlayer(previous => ({ src: embedUrl(id, start), version: (previous?.version ?? 0) + 1 }));
  }

  function openVideo(event: FormEvent) {
    event.preventDefault();
    if (request.current) return;
    const id = parseYouTubeLink(url);
    if (!id) {
      setLinkNotice({ text: 'Liên kết YouTube không hợp lệ. Hãy kiểm tra địa chỉ HTTPS và mã video.', error: true });
      return;
    }
    if (videoId && id !== videoId) {
      importVersion.current++;
      setTranscript([]);
      setPaste('');
      setImportNotice({ text: 'Đã đổi video. Hãy nhập bản chép lời tương ứng với nguồn mới.' });
    }
    setVideoId(id);
    setTime(0);
    setActiveIndex(findActiveCue(id === videoId || !videoId ? cues : [], 0));
    openPlayer(id);
    setLinkNotice({ text: 'Đã gửi video tới trình phát YouTube.' });
  }

  function importText(text: string, format: SubtitleFormat = 'auto') {
    if (new TextEncoder().encode(text).byteLength > maxTranscriptBytes) {
      setImportNotice({ text: 'Bản chép lời vượt quá 256 KiB.', error: true });
      return false;
    }
    const next = parseTranscript(text, format);
    if (!next.length) {
      setImportNotice({ text: 'Không tìm thấy dòng nào. Hãy kiểm tra văn bản hoặc mốc thời gian SRT/VTT.', error: true });
      return false;
    }
    setTranscript(next);
    if (mode === 'local-media' && mediaRef.current) setActiveIndex(findActiveCue(next, mediaRef.current.currentTime));
    setImportNotice({ text: `Đã nhập ${next.length.toLocaleString('vi-VN')} dòng.` });
    return true;
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || request.current) return;
    const version = ++importVersion.current;
    const format = /\.(srt|vtt)$/i.exec(file.name)?.[1].toLowerCase();
    if ((format !== 'srt' && format !== 'vtt') || file.size > maxTranscriptBytes) {
      setImportNotice({ text: 'Hãy chọn tệp .srt hoặc .vtt không quá 256 KiB.', error: true });
      return;
    }
    try {
      const text = await file.text();
      if (version === importVersion.current) importText(text, format);
    } catch {
      if (version === importVersion.current) setImportNotice({ text: 'Không đọc được tệp trên thiết bị.', error: true });
    }
  }

  function importMedia(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setMedia({ url: URL.createObjectURL(file), name: file.name, audio: file.type.startsWith('audio/') || /\.(?:mp3|wav|m4a|ogg|flac)$/i.test(file.name) });
    setMediaPlaying(false);
    setMediaError(false);
    syncMedia(0);
  }

  function syncMedia(seconds: number) {
    setTime(seconds);
    setActiveIndex(findActiveCue(cues, seconds));
  }

  function seek(index: number) {
    const start = cues[index].start;
    if (mode === 'youtube') {
      if (!videoId || start === null) {
        setLinkNotice({ text: 'Hãy mở video trước khi dùng mốc thời gian.', error: true });
        return;
      }
      openPlayer(videoId, start);
      setLinkNotice({ text: `Đã mở lại trình phát tại ${formatTime(start)}.` });
    } else if (mode === 'local-media' && mediaRef.current && start !== null) {
      mediaRef.current.currentTime = start;
    } else if (mode === 'read-along') {
      stopReading();
    }
    setActiveIndex(index);
    setTime(start ?? 0);
  }

  function capture(index: number, term: string) {
    if (request.current || !cues[index]) return;
    const sentence = cues[index].text;
    setDraft({ ...emptyDraft, term, sentence, index });
    setSaveNotice(sentence.length > 800 || term.length > 120 ? { text: 'Hãy rút gọn cụm từ (120 ký tự) hoặc câu (800 ký tự) trước khi lưu.', error: true } : undefined);
    (term ? meaningRef : termRef).current?.focus({ preventScroll: true });
  }

  async function saveCard(event: FormEvent) {
    event.preventDefault();
    if (request.current || mode !== 'youtube' || !videoId || !cues.length) return;
    const body = { videoId, term: draft.term.trim(), meaning: draft.meaning.trim(), sentence: draft.sentence.trim(),
      phonetic:draft.phonetic.trim() || undefined, exampleEn:draft.exampleEn.trim() || undefined };
    if (!body.term || body.term.length > 120 || !body.meaning || body.meaning.length > 240 || !body.sentence || body.sentence.length > 800) {
      setSaveNotice({ text: 'Các trường không được để trống hoặc vượt giới hạn ký tự.', error: true });
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    importVersion.current++;
    setSaving(true);
    setSaveNotice({ text: 'Đang lưu thẻ…' });
    try {
      const response = await fetch('/api/v1/video/cards', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      });
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setSaveNotice({ error: true, text: response.status === 409 ? 'Thẻ này đã tồn tại. Hãy kiểm tra trong Ôn thẻ.' :
          response.status === 400 || response.status === 422 ? 'Dữ liệu thẻ không hợp lệ. Hãy kiểm tra các trường rồi thử lại.' :
            'Máy chủ chưa xác nhận lưu thẻ. Nội dung nhập vẫn còn.' });
        return;
      }
      const { card } = await response.json();
      if (controller.signal.aborted) return;
      if (typeof card?.id !== 'string' || card.videoId !== body.videoId) throw new Error('Unconfirmed video card');
      setDraft(emptyDraft);
      setSaveNotice({ text: 'Đã lưu thẻ cùng nguồn video. Bạn có thể xem thẻ trong Ôn thẻ.' });
      void Promise.resolve().then(() => onStudyChanged?.()).catch(error => console.error('Could not refresh study progress', error));
    } catch {
      if (!controller.signal.aborted) setSaveNotice({ text: 'Không xác nhận được việc lưu thẻ. Hãy kiểm tra Ôn thẻ trước khi thử lại.', error: true });
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  function cueWords(cue: Cue, index: number, oled = false) {
    if (cue.text.length > 800) return cue.text;
    const words = cue.text.split(/\s+/);
    return words.map((word, i) => {
      const term = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      const picked = draft.index === index && term.toLowerCase() === draft.term.toLowerCase();
      return <span key={i}>
        {term && word.length <= 120 ? <button type="button" data-cue-word={term} aria-pressed={picked} disabled={saving}
          className={`inline appearance-none border-0 px-[2px] py-0 m-0 text-left rounded-xs transition-colors cursor-pointer select-text ${oled
            ? picked ? 'bg-[var(--oe-oled-ice)] text-[#141517]' : 'bg-transparent text-[var(--oe-oled-ink)] hover:text-[var(--oe-oled-ice)]'
            : picked ? 'bg-[var(--oe-accent-cobalt)]/25 underline decoration-[var(--oe-accent-cobalt)]' : 'bg-transparent hover:bg-[var(--oe-accent-cobalt)]/15'}`}
          onClick={() => {
            if (selection?.index === index) return;
            capture(index, term);
          }}>{word}</button> : word}{i < words.length - 1 ? ' ' : ''}
      </span>;
    });
  }

  const mediaEvents = {
    onPlay: () => setMediaPlaying(true),
    onPause: () => setMediaPlaying(false),
    onEnded: () => setMediaPlaying(false),
    onError: () => { setMediaPlaying(false); setMediaError(true); },
    onTimeUpdate: (event: FormEvent<HTMLMediaElement>) => syncMedia(event.currentTarget.currentTime),
    onSeeked: (event: FormEvent<HTMLMediaElement>) => syncMedia(event.currentTarget.currentTime),
  };

  return (
    <section aria-label="Video Lab" className="space-y-5">
      <div className="oe-panel border-[var(--oe-border-strong)] rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-[var(--oe-ink-primary)]">
          <Sparkles className="w-4 h-4 text-[var(--oe-accent-cobalt)] shrink-0" aria-hidden="true" />
          <span><strong>Video Lab:</strong> Nghe, đọc bản chép lời và nhặt từ trong ngữ cảnh để lưu vào Ôn thẻ.</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="min-w-0 lg:col-span-6 oe-panel rounded-md p-5 space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--oe-border-grid)] pb-2.5">
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold text-[var(--oe-ink-primary)] truncate">{mode === 'local-media' && media ? media.name : 'Video Lab — Trình phát & Phụ đề'}</h1>
              <p className="text-xs text-[var(--oe-ink-muted)]">{mode === 'youtube' ? 'Mở video và dùng mốc giờ trong script để tua.' : mode === 'local-media' ? 'Đồng bộ script có mốc giờ với video hoặc âm thanh trên máy.' : 'Nghe giọng đọc trên thiết bị theo từng dòng.'}</p>
            </div>
            <span className="font-mono-tech text-xs text-[var(--oe-accent-cobalt)] shrink-0">{reading ? 'ĐANG ĐỌC' : mediaPlaying ? 'ĐANG PHÁT FILE' : 'SẴN SÀNG'}</span>
          </header>

          <div className="grid grid-cols-3 gap-1 bg-[var(--oe-bg-inset)] p-1 rounded border border-[var(--oe-border-grid)]" role="group" aria-label="Chọn nguồn phát đồng bộ">
            {modes.map(([value, label]) => <button type="button" key={value} disabled={saving} aria-pressed={mode === value} onClick={() => changeMode(value)} className={`px-2 py-1.5 text-[11px] sm:text-xs font-medium rounded text-center transition-colors ${mode === value ? 'bg-[var(--oe-bg-raised)] text-[var(--oe-ink-primary)] shadow-xs' : 'text-[var(--oe-ink-muted)] hover:text-[var(--oe-ink-primary)]'}`}>{label}</button>)}
          </div>

          {mode === 'youtube' && <>
            <form data-video="link-form" onSubmit={openVideo} className="space-y-2">
              <label htmlFor="yt-url" className="block text-xs text-[var(--oe-ink-secondary)]">Liên kết video YouTube</label>
              <div className="flex flex-wrap sm:flex-nowrap gap-2">
                <input id="yt-url" data-video="url" type="text" inputMode="url" autoComplete="off" spellCheck={false} required disabled={saving} value={url}
                  aria-invalid={linkNotice?.error || undefined} onChange={event => { setUrl(event.target.value); setLinkNotice(undefined); }} placeholder="https://www.youtube.com/watch?v=…" className={`flex-1 font-mono-tech ${field}`} />
                <button type="submit" disabled={saving} className={primary}><VideoIcon className="w-3.5 h-3.5" aria-hidden="true" />Mở video</button>
              </div>
              <p data-video="link-note" className={muted}>{videoId ? 'Mở video khác sẽ xóa bản chép lời và thẻ nháp hiện tại.' : 'Chấp nhận liên kết HTTPS dạng watch, Shorts, live và youtu.be.'}</p>
            </form>
            <Status name="link-status" notice={linkNotice} />
            <div data-video="player" className="aspect-video oe-oled rounded overflow-hidden relative">
              {player ? <iframe key={player.version} src={player.src} title="Trình phát video YouTube" allow="encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="w-full h-full border-0" /> :
                <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-xs text-[var(--oe-oled-muted)]"><Play className="w-6 h-6 mb-2" aria-hidden="true" />Chưa mở video</div>}
            </div>
            <div className={`space-y-1 ${muted}`}>
              <p>Trình phát ưu tiên phụ đề tiếng Anh nếu có. Phụ đề YouTube không tự chuyển thành script hay đồng bộ với script đã nhập.</p>
              <p data-video="fallback" hidden={!videoId}>Nếu video không phát trong trang, <a data-video="watch" target="_blank" rel="noopener noreferrer" href={videoId ? `https://www.youtube.com/watch?v=${videoId}` : undefined} className="text-[var(--oe-accent-cobalt)] underline">mở trên YouTube (tab mới) ↗</a>.</p>
            </div>
          </>}

          {mode === 'local-media' && <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--oe-bg-inset)] border border-[var(--oe-border-grid)] rounded p-3">
              <p className="text-xs text-[var(--oe-ink-secondary)]">File cục bộ chỉ phát trên thiết bị này.</p>
              <label className={`${primary} cursor-pointer focus-within:outline`}><FileAudio className="w-3.5 h-3.5" aria-hidden="true" />Chọn video / audio<input type="file" accept="video/*,audio/*" onChange={importMedia} className="sr-only" /></label>
            </div>
            <div className="aspect-video oe-oled rounded overflow-hidden flex flex-col items-center justify-center">
              {media ? media.audio ? <audio key={media.url} ref={node => { mediaRef.current = node; }} src={media.url} controls {...mediaEvents} className="w-full max-w-sm" /> :
                <video key={media.url} ref={node => { mediaRef.current = node; }} src={media.url} controls playsInline {...mediaEvents} className="w-full h-full bg-black" /> :
                <><FileAudio className="w-7 h-7 text-[var(--oe-oled-ice)] mb-2" aria-hidden="true" /><p className="p-2 text-center text-xs text-[var(--oe-oled-ink)]">Chưa chọn tệp video hoặc audio từ máy</p></>}
            </div>
            {mediaError && <p role="status" className={muted}>Trình duyệt không phát được tệp này. Hãy thử định dạng khác.</p>}
          </div>}

          {mode === 'read-along' && <div className="oe-oled rounded p-4 space-y-3 border border-[var(--oe-oled-border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--oe-oled-ink)]"><Volume2 className="w-4 h-4 text-[var(--oe-oled-ice)]" aria-hidden="true" />Đọc theo Script</div>
              <div className="flex items-center gap-1" role="group" aria-label="Tốc độ đọc script">
                {[0.85, 1, 1.15].map(rate => <button key={rate} type="button" disabled={reading} aria-pressed={readRate === rate} onClick={() => setReadRate(rate)} className={`px-2 py-0.5 font-mono-tech text-[11px] rounded border transition-colors ${readRate === rate ? 'bg-[#252930] text-[var(--oe-oled-ice)] border-[var(--oe-oled-ice)]/60' : 'text-[var(--oe-oled-muted)] border-[var(--oe-oled-border)] hover:text-[var(--oe-oled-ink)]'}`}>{rate}x</button>)}
              </div>
            </div>
            <p className="text-xs text-[var(--oe-oled-muted)] leading-relaxed">Nhập bản chép lời hoặc văn bản tiếng Anh; giọng đọc trên thiết bị sẽ theo từng dòng.</p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={!cues.length} onClick={() => reading ? stopReading() : startReading()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[var(--oe-oled-accent)] text-[#141517] text-xs font-semibold hover:opacity-90 disabled:opacity-50">{reading ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}{reading ? 'Dừng đọc' : 'Phát giọng đọc'}</button>
              <button type="button" onClick={() => startReading(0)} disabled={!cues.length} className="px-3 py-2 rounded bg-[#22262e] hover:bg-[#2c313b] border border-[var(--oe-oled-border)] text-xs text-[var(--oe-oled-ink)] disabled:opacity-50">Đọc lại từ đầu</button>
            </div>
            {readNotice && <p role="status" className="text-xs text-[var(--oe-oled-muted)]">{readNotice.text}</p>}
          </div>}

          <div className="oe-oled rounded p-4 space-y-2">
            <p className="text-[11px] font-mono-tech text-[var(--oe-oled-muted)]">{mode === 'youtube' ? 'DÒNG PHỤ ĐỀ ĐÃ CHỌN' : 'DÒNG PHỤ ĐỀ HIỆN TẠI'} · {activeCue && mode !== 'local-media' && activeCue.start === null ? '—' : formatTime(time)}</p>
            <div ref={captionRef} data-testid="active-video-caption" data-cue-text={activeCue ? activeIndex : undefined} lang="en" className="h-20 overflow-y-auto [overflow-anchor:none] [overflow-wrap:anywhere] text-sm sm:text-base font-medium text-[var(--oe-oled-ink)] leading-relaxed tracking-[0.01em] select-text">
              {activeCue ? cueWords(activeCue, activeIndex, true) : <span lang="vi" className="text-[var(--oe-oled-muted)]">Chưa có phụ đề tại mốc thời gian này.</span>}
            </div>
          </div>

          <form data-video="card-form" onSubmit={saveCard} className="bg-[var(--oe-bg-inset)] border border-[var(--oe-border-grid)] rounded p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-medium text-[var(--oe-ink-secondary)]">Nhặt từ mới từ script vào Ôn thẻ</h2>
              {sourceCue?.start != null && <span className="font-mono-tech text-[11px] text-[var(--oe-accent-cobalt)]">Mốc {formatTime(sourceCue.start)}</span>}
            </div>
            <p data-video="source" className={muted}>{mode === 'youtube' && videoId ? `Nguồn thẻ: YouTube / ${videoId}` : 'Chỉ lưu được thẻ có nguồn YouTube. Hãy mở video tương ứng trong chế độ YouTube.'}</p>
            <fieldset data-video="card-fields" disabled={saving} className="min-w-0 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input id="video-phrase-input" ref={termRef} data-video="term" lang="en" aria-label="Cụm từ tiếng Anh từ Video Lab" placeholder="Bấm từ trong script hoặc nhập cụm từ" required maxLength={120} value={draft.term} onChange={event => setDraft({ ...draft, term: event.target.value, meaning:'', phonetic:'', exampleEn:'' })} className={field} />
                <input id="video-meaning-input" ref={meaningRef} data-video="meaning" aria-label="Nghĩa tiếng Việt từ Video Lab" placeholder="Nhập nghĩa tiếng Việt" required maxLength={240} value={draft.meaning} onChange={event => setDraft({ ...draft, meaning: event.target.value })} className={field} />
              </div>
              <label className={`flex items-start gap-2 ${muted}`}><input type="checkbox" checked={onlineLookup} onChange={event => setOnlineLookup(event.target.checked)} /> Tra online khi không có trong từ điển cục bộ (chỉ gửi từ/cụm từ tới Free Dictionary API và MyMemory).</label>
              <Status name="lookup-status" notice={lookupNotice} />
              <input data-video="phonetic" aria-label="Phiên âm IPA" placeholder="Phiên âm IPA (nếu có)" maxLength={120} value={draft.phonetic} onChange={event => setDraft({...draft,phonetic:event.target.value})} className={`w-full ${field}`} />
              <textarea data-video="example" lang="en" aria-label="Ví dụ tiếng Anh" placeholder="Ví dụ tiếng Anh bổ sung (nếu có)" rows={2} maxLength={400} value={draft.exampleEn} onChange={event => setDraft({...draft,exampleEn:event.target.value})} className={`w-full ${field}`} />
              <textarea data-testid="captured-sentence-preview" data-video="sentence" lang="en" aria-label="Câu trong bản chép lời" placeholder="Câu trong bản chép lời" rows={2} required maxLength={800} value={draft.sentence} onChange={event => setDraft({ ...draft, sentence: event.target.value })} className={`w-full ${field}`} />
              <button type="submit" data-video="save" disabled={saving || mode !== 'youtube' || !videoId || !cues.length} className={primary}><BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />Lưu vào Ôn thẻ</button>
            </fieldset>
            <Status name="save-status" notice={saveNotice} />
          </form>
        </div>

        <div className="min-w-0 lg:col-span-6 oe-panel rounded-md p-5 space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--oe-border-grid)] pb-2.5">
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--oe-ink-primary)]">Script theo dòng ({cues.length} dòng)</h2>
              <p className={muted}>Bấm mốc giờ để tua · Bấm vào từ hoặc bôi đen một cụm để nhặt vào Ôn thẻ</p>
              {mode === 'youtube' && <p className={muted}>Video Lab không đọc phụ đề từ trình phát. Nếu trang YouTube có mục “Hiện bản chép lời”, hãy sao chép vào ô bên dưới, hoặc nhập file .srt/.vtt.</p>}
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--oe-ink-secondary)] cursor-pointer select-none"><input id="auto-scroll-toggle" type="checkbox" checked={autoScroll} onChange={event => setAutoScroll(event.target.checked)} className="accent-[var(--oe-accent-signal)]" />Tự cuộn theo dòng</label>
          </header>

          <div data-video="transcript" hidden={!cues.length} className="space-y-2">
            <ol ref={listRef} data-video="rows" data-testid="subtitle-scroll-list" tabIndex={0} aria-label="Các dòng bản chép lời" className="space-y-2 h-[380px] overflow-y-auto pr-1 relative [overflow-anchor:none]">
              {cues.slice(0, visibleCount).map((cue, index) => {
                const active = activeIndex === index;
                return <li key={index} data-row={index} data-active-cue={active ? 'true' : undefined} className={`w-full text-left p-3 rounded border transition-colors ${active ? 'bg-[var(--oe-bg-raised)] border-[var(--oe-accent-signal)] shadow-xs' : 'bg-[var(--oe-bg-inset)] border-[var(--oe-border-grid)] hover:border-[var(--oe-border-strong)]'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-xs">
                    {cue.start !== null ? <button type="button" data-action="seek" onClick={() => seek(index)} aria-label={`Tua video tới ${formatTime(cue.start)}`} className="text-[var(--oe-accent-cobalt)] hover:underline cursor-pointer">{formatTime(cue.start)}{cue.end !== null && ` → ${formatTime(cue.end)}`}</button> : <span className={muted}>—</span>}
                    <div className="flex items-center gap-2">
                      {active && <span className="text-[10px] font-semibold text-[var(--oe-accent-cobalt)]">{mode === 'youtube' ? 'ĐÃ CHỌN' : 'HIỆN TẠI'}</span>}
                      <button type="button" data-action="capture" disabled={saving} onClick={() => capture(index, '')} className="text-[var(--oe-accent-cobalt)] hover:underline disabled:opacity-50">Dùng dòng</button>
                    </div>
                  </div>
                  <p data-cue-text={index} lang="en" className="mt-1 text-sm text-[var(--oe-ink-primary)] leading-relaxed tracking-[0.01em] select-text [overflow-wrap:anywhere]">{cueWords(cue, index)}</p>
                </li>;
              })}
            </ol>
            <div className="flex flex-wrap gap-2">
              <button type="button" data-video="use-selection" disabled={!selection || saving} onMouseDown={event => event.preventDefault()} onClick={() => { if (selection) capture(selection.index, selection.term); setSelection(null); }} className={secondary}>Dùng cụm đã bôi đen</button>
              {visibleCount < cues.length && <button type="button" data-video="more" onClick={() => { focusRow.current = visibleCount; setVisibleCount(visibleCount + rowsPerPage); }} className={secondary}>Hiện thêm dòng</button>}
            </div>
          </div>
          <p data-video="empty" hidden={!!cues.length} className="p-4 text-xs text-[var(--oe-ink-muted)] border border-dashed border-[var(--oe-border-strong)] rounded">Chưa có bản chép lời. Bạn có thể nhập trước cả khi mở video.</p>

          <form data-video="paste-form" onSubmit={event => { event.preventDefault(); if (request.current) return; importVersion.current++; if (importText(paste)) setPaste(''); }} className="space-y-2 pt-2 border-t border-[var(--oe-border-grid)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="vtt-editor" className="text-xs font-medium text-[var(--oe-ink-secondary)]">Dán .SRT/.VTT, transcript có mốc giờ, hoặc văn bản tiếng Anh</label>
              <label className={`${secondary} ${saving ? 'opacity-50' : 'cursor-pointer'} focus-within:outline`}><Upload className="w-3.5 h-3.5 text-[var(--oe-accent-cobalt)]" aria-hidden="true" />Tải tệp .SRT / .VTT<input data-video="file" type="file" accept=".srt,.vtt" disabled={saving} onChange={importFile} className="sr-only" /></label>
            </div>
            <textarea id="vtt-editor" data-video="paste" lang="en" rows={5} maxLength={maxTranscriptBytes} value={paste} disabled={saving} onChange={event => setPaste(event.target.value)} placeholder="Văn bản thuần, SRT hoặc VTT" className={`w-full font-mono-tech ${field}`} />
            <button type="submit" disabled={saving} className={secondary}>Nhập văn bản</button>
            <p className={muted}>Tối đa 256 KiB. Bản chép lời không được tải lên; chỉ cụm từ tra cứu và thông tin thẻ bạn lưu được gửi tới máy chủ localhost.</p>
          </form>
          <Status name="import-status" notice={importNotice} />
        </div>
      </div>
    </section>
  );
}

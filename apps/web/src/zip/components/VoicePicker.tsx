import { kokoroVoices, kokoroVoiceSchema } from '@orbit/contracts';
import { useEffect, useRef, useState } from 'react';

type Voice = typeof kokoroVoices[number]['id'] | 'browser';
const key = 'orbit:reading-voice';
function storedVoice(): Voice {
  try {
    const value = localStorage.getItem(key);
    if (value === 'browser') return value;
    const result = kokoroVoiceSchema.safeParse(value);
    if (result.success) return result.data;
  } catch { /* Storage is optional. */ }
  return 'am_michael';
}

export function VoicePicker({voice,onChange}: {voice:Voice; onChange:(voice:Voice)=>void}) {
  return <label className="flex flex-wrap items-center gap-2 text-xs">
    Giọng đọc
    <select className="rounded border border-[var(--oe-border-strong)] bg-[var(--oe-bg-raised)] px-2 py-1.5 text-[var(--oe-ink-primary)]"
      value={voice} onChange={event => {
        const value = event.currentTarget.value;
        if (value === 'browser') onChange(value);
        else { const result = kokoroVoiceSchema.safeParse(value); if (result.success) onChange(result.data); }
      }}>
      {kokoroVoices.map(({id,label}) => <option key={id} value={id}>{label} (Kokoro)</option>)}
      <option value="browser">Trình duyệt (dự phòng)</option>
    </select>
  </label>;
}

export function useReadingVoice() {
  const [voice,setVoice] = useState(storedVoice);
  const [status,setStatus] = useState('');
  const [pending,setPending] = useState(false);
  const active = useRef<AbortController | null>(null);
  const [url,setUrl] = useState<string>();
  const objectUrl = useRef<string | undefined>(undefined);
  const audio = useRef<HTMLAudioElement>(null);
  function release() {
    active.current?.abort();
    active.current = null;
    audio.current?.pause();
    window.speechSynthesis?.cancel();
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = undefined;
  }
  useEffect(() => release, []);
  useEffect(() => {
    const element = audio.current;
    if (!url || !element) return;
    let current = true;
    void element.play().catch(error => {
      if (current && error?.name === 'NotAllowedError') setStatus('Bản đọc đã sẵn sàng. Bấm ▶ trên thanh phát để nghe.');
    });
    return () => { current = false; };
  }, [url]);
  function stop() {
    release();
    setPending(false);
    setUrl(undefined);
    setStatus('');
  }
  function choose(next:Voice) {
    stop();
    setVoice(next);
    try { localStorage.setItem(key,next); } catch { /* Available for this view. */ }
  }
  async function play(text:string) {
    stop();
    if (voice === 'browser') {
      const engine = window.speechSynthesis;
      const local = engine?.getVoices().find(v => v.localService && /^en\b/i.test(v.lang));
      if (!local) { setStatus('Chưa có giọng tiếng Anh cục bộ của trình duyệt.'); return; }
      engine.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = local;
      utterance.lang = local.lang;
      engine.speak(utterance);
      return;
    }
    window.speechSynthesis?.cancel();
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setStatus('Đang tạo giọng Kokoro trên máy…');
    try {
      const response = await fetch('/api/v1/speech', {method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({voice,text}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(90_000)])});
      if (response.status === 429) {
        if (active.current === controller) setStatus('Kokoro đang đọc yêu cầu khác. Bạn thử lại sau vài giây nhé.');
        return;
      }
      if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/wav')) throw new Error('Audio unavailable');
      const blob = await response.blob();
      if (active.current !== controller) return;
      objectUrl.current = URL.createObjectURL(blob);
      setUrl(objectUrl.current);
      setStatus('');
    } catch {
      if (active.current === controller) setStatus('Chưa tạo được giọng Kokoro. Thử lại hoặc chọn giọng trình duyệt.');
    } finally {
      if (active.current === controller) { active.current = null; setPending(false); }
    }
  }
  const player = url && <audio key={url} ref={audio} src={url} controls aria-label="Bản đọc Kokoro" className="block w-full max-w-md"
    onPlaying={() => setStatus('')}
    onError={() => setStatus('Không phát được bản đọc Kokoro. Thử lại hoặc chọn giọng trình duyệt.')} />;
  return {voice,choose,play,stop,pending,status,player};
}

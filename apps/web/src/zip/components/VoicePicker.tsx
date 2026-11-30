import { azureVoices, kokoroVoices } from '@orbit/contracts';
import { useEffect, useRef, useState } from 'react';

const voices = [...kokoroVoices,...azureVoices];
type Voice = typeof voices[number]['id'] | 'browser';
type AudioVoice = Exclude<Voice,'browser'>;
const cloudVoice = (voice:Voice) => azureVoices.find(option => option.id === voice);
const voiceFromValue = (value:string | null): Voice | undefined => value === 'browser' ? value : voices.find(v => v.id === value)?.id;
const key = 'orbit:reading-voice';
const clips = new Map<string,Blob>();
const requests = new Map<string,Promise<Blob>>();
let cacheBytes = 0;
let warming: Promise<unknown> | undefined;
let foregroundWaiters = 0;
let savedCardPreparation: (()=>void) | undefined;
const clipKey = (voice:AudioVoice, text:string) => JSON.stringify([voice,text.trim()]);

async function fetchClip(voice:AudioVoice,text:string, share?:AbortSignal) {
  const azure = cloudVoice(voice);
  if (azure && !share) throw new Error('Cloud speech requires a playback click');
  const id = clipKey(voice,text);
  const cached = clips.get(id);
  if (cached) return cached;
  const existing = requests.get(id);
  if (existing) return existing;
  const request = (async () => {
    const response = await fetch('/api/v1/speech', {method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(azure ? {voice,text,shareWithAzure:true} : {voice,text}),
      signal:share ? AbortSignal.any([share,AbortSignal.timeout(4500)]) : AbortSignal.timeout(90_000)});
    if (response.status === 429) throw new Error('busy');
    if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/wav')) throw new Error('Audio unavailable');
    const blob = await response.blob();
    if (blob.size <= 8_000_000) {
      clips.set(id,blob);
      cacheBytes += blob.size;
      while (clips.size > 48 || cacheBytes > 16_000_000) {
        const oldest = clips.keys().next().value!;
        cacheBytes -= clips.get(oldest)!.size;
        clips.delete(oldest);
      }
    }
    return blob;
  })();
  requests.set(id,request);
  try { return await request; } finally { requests.delete(id); }
}

export function preparePronunciation(voice:Voice,texts:string[]) {
  if (voice === 'browser' || cloudVoice(voice)) return;
  let cancelled = false;
  void (async () => {
    for (const text of texts) {
      // Only synthesize one clip at a time. A changed card drops the rest of this batch.
      while (!cancelled && requests.size) await Promise.allSettled(requests.values());
      if (cancelled || foregroundWaiters) return;
      if (clips.has(clipKey(voice,text))) continue;
      const job = fetchClip(voice,text);
      warming = job.catch(() => {});
      try { await job; } catch { return; } finally { warming = undefined; }
    }
  })();
  return () => { cancelled = true; };
}

export function prepareSavedCardAudio(term:string,example?:string) {
  // Saving the card is already complete; audio preparation is best-effort.
  savedCardPreparation?.();
  savedCardPreparation = preparePronunciation(storedVoice(),example ? [term,example] : [term]);
}

function storedVoice(): Voice {
  try {
    return voiceFromValue(localStorage.getItem(key)) ?? 'am_michael';
  } catch { /* Storage is optional. */ }
  return 'am_michael';
}

export function VoicePicker({voice,onChange}: {voice:Voice; onChange:(voice:Voice)=>void}) {
  return <div className="space-y-1"><label className="flex flex-wrap items-center gap-2 text-xs">
    Giọng đọc
    <select className="rounded border border-[var(--oe-border-strong)] bg-[var(--oe-bg-raised)] px-2 py-1.5 text-[var(--oe-ink-primary)]"
      value={voice} onChange={event => {
        const value = voiceFromValue(event.currentTarget.value);
        if (value) onChange(value);
      }}>
      {azureVoices.map(({id,label}) => <option key={id} value={id}>{label} (Azure · online)</option>)}
      {kokoroVoices.map(({id,label}) => <option key={id} value={id}>{label} (Kokoro)</option>)}
      <option value="browser">Trình duyệt (dự phòng)</option>
    </select>
  </label>{cloudVoice(voice) && <p className="text-xs text-[var(--oe-ink-muted)]">Chỉ khi bạn bấm nghe, Orbit mới gửi đoạn tiếng Anh đã chọn đến Microsoft Azure. Nếu không dùng được Azure, Orbit đọc bằng Kokoro trên máy.</p>}</div>;
}

export function useReadingVoice({oneClick = false} = {}) {
  const [voice,setVoice] = useState(storedVoice);
  const [status,setStatus] = useState('');
  const [pending,setPending] = useState(false);
  const active = useRef<AbortController | null>(null);
  const [url,setUrl] = useState<string>();
  const objectUrl = useRef<string | undefined>(undefined);
  const audio = useRef<HTMLAudioElement>(null);
  const inlineAudio = useRef<HTMLAudioElement | null>(null);
  function release() {
    active.current?.abort();
    active.current = null;
    audio.current?.pause();
    inlineAudio.current?.pause();
    inlineAudio.current = null;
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
      if (current && error?.name === 'NotAllowedError') setStatus(message => `${message ? `${message} ` : ''}Bấm ▶ trên thanh phát để nghe.`);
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
    savedCardPreparation?.();
    savedCardPreparation = undefined;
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
    const controller = new AbortController();
    active.current = controller;
    const azure = cloudVoice(voice);
    let fallback = false;
    try {
      let blob = clips.get(clipKey(voice,text));
      if (!blob) {
        setPending(true);
        if (azure) {
          setStatus('Đang lấy giọng đọc Azure…');
          try { blob = await fetchClip(voice,text,controller.signal); }
          catch {
            if (active.current !== controller) return;
            fallback = true;
          }
        }
      }
      if (!blob && active.current === controller) {
        const localVoice = azure?.fallback ?? voice;
        setStatus(fallback ? 'Azure không khả dụng. Đang tạo giọng Kokoro trên máy…' : 'Đang tạo giọng Kokoro trên máy…');
        foregroundWaiters++;
        try {
          if (!clips.has(clipKey(localVoice,text)) && warming && !requests.has(clipKey(localVoice,text))) await warming;
          if (active.current !== controller) return;
          blob = await fetchClip(localVoice,text);
        } finally { foregroundWaiters--; }
      }
      if (active.current !== controller || !blob) return;
      objectUrl.current = URL.createObjectURL(blob);
      setStatus(fallback ? 'Đang dùng giọng Kokoro trên máy.' : '');
      if (oneClick) {
        const element = new Audio(objectUrl.current);
        inlineAudio.current = element;
        await element.play();
      } else setUrl(objectUrl.current);
    } catch (error) {
      if (active.current !== controller) return;
      if (error instanceof DOMException && error.name === 'NotAllowedError') setStatus('Bản đọc đã sẵn sàng. Bấm lại nút nghe để phát.');
      else if (error instanceof Error && error.message === 'busy') setStatus('Kokoro đang chuẩn bị audio. Bạn thử lại sau vài giây nhé.');
      else setStatus(azure && !fallback ? 'Chưa phát được bản đọc Azure.' : 'Chưa phát được giọng Kokoro. Thử lại hoặc chọn giọng trình duyệt.');
    } finally {
      if (active.current === controller) { active.current = null; setPending(false); }
    }
  }
  const player = url && <audio key={url} ref={audio} src={url} controls aria-label="Bản đọc" className="block w-full max-w-md"
    onPlaying={() => setStatus(message => message.replace(/ ?Bấm ▶ trên thanh phát để nghe\.$/,''))}
    onError={() => setStatus('Không phát được bản đọc. Thử lại hoặc chọn giọng trình duyệt.')} />;
  return {voice,choose,play,stop,pending,status,player};
}

import { useEffect, useState, type RefObject } from 'react';

const sampleVoices: Record<string, string> = {
  'small-habits': 'Mỹ · Heart',
  'quiet-code-review': 'Anh · Emma',
};

export function LessonAudioSample({lessonId, transcriptText, audioRef, onPlaying}: {
  lessonId: string;
  transcriptText?: string;
  audioRef: RefObject<HTMLAudioElement | null>;
  onPlaying: () => void;
}) {
  const voice = Object.hasOwn(sampleVoices, lessonId) ? sampleVoices[lessonId] : undefined;
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!voice || !transcriptText || !globalThis.crypto?.subtle) return;
    const abort = new AbortController();
    void crypto.subtle.digest('SHA-256', new TextEncoder().encode(transcriptText)).then(async bytes => {
      const hash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2,'0')).join('').slice(0,16);
      const path = `${import.meta.env.BASE_URL}lesson-audio/${encodeURIComponent(lessonId)}-${hash}.wav`;
      const r = await fetch(path, {method:'HEAD',signal:abort.signal});
      if (!abort.signal.aborted && r.ok && /^audio\//i.test(r.headers.get('content-type') ?? '')) setUrl(path);
    }).catch(() => {});
    return () => abort.abort();
  }, [lessonId, transcriptText, voice]);

  if (!url) return null;
  return <>
    <div className="space-y-2 rounded border border-[var(--oe-oled-border)] p-3">
      <p className="text-sm font-semibold text-[var(--oe-oled-ink)]">A · Kokoro ({voice})</p>
      {failed ? <p role="status" className="text-xs text-[var(--oe-oled-muted)]">Không phát được mẫu Kokoro. Bạn vẫn có thể dùng bản B bên dưới.</p>
        : <><audio ref={audioRef} aria-label={`Bản nghe Kokoro, giọng ${voice}`} controls preload="none" src={url}
          className="block w-full max-w-md" onPlaying={onPlaying} onError={() => setFailed(true)} />
          <p className="text-xs text-[var(--oe-oled-muted)]">Cùng nội dung với bản B bên dưới. Hai bản có thanh phát riêng.</p></>}
    </div>
    <p className="text-xs font-semibold text-[var(--oe-oled-ink)]">B · Giọng trình duyệt</p>
  </>;
}

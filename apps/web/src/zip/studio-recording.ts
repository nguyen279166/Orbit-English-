import { useEffect, useRef, useState } from 'react';
import { OutputError, outputRequest, recordingPath } from './studio-api.js';
import type { Recording } from './studio-api.js';

type RecorderMode = 'audio' | 'timer-only';
type Phase = 'idle' | 'asking' | 'recording' | 'practice' | 'stopping' | 'preview';
type StopReason = 'manual' | 'time' | 'size';
type Pending = { blob: Blob; url: string; duration: number };
type Attempt = { duration: number } & (
  { kind: 'timer' } | { kind: 'local'; url: string } | { kind: 'saved'; recordingId: string }
);
const maxMs = 120_000;
const maxBytes = 4 * 1024 * 1024;
const supportedTypes = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/ogg'];

export function formatTimecode(seconds: number, withTenths = false) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(Math.floor(safe % 60)).padStart(2, '0');
  return `${mins}:${secs}${withTenths ? `.${Math.floor((safe * 10) % 10)}` : ''}`;
}

type Capture = {
  stream?: MediaStream;
  context?: AudioContext;
  recorder?: MediaRecorder;
  clock?: number;
  limit?: number;
  meter?: number;
  start?: number;
  end?: number;
  reason?: StopReason;
};

function stopClock(capture: Capture) {
  window.clearInterval(capture.clock);
  window.clearTimeout(capture.limit);
}

function releaseCapture(capture: Capture) {
  stopClock(capture);
  window.clearInterval(capture.meter);
  const recorder = capture.recorder;
  if (recorder) {
    recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
    try {
      if (recorder.state !== 'inactive') recorder.stop();
    } catch { /* Always release the stream even if the recorder already stopped. */ }
  }
  capture.stream?.getTracks().forEach(track => track.stop());
  if (capture.context && capture.context.state !== 'closed') void capture.context.close().catch(() => {});
}

function releaseAttempts(attempts: Attempt[]) {
  for (const attempt of attempts) {
    if (attempt.kind === 'local') URL.revokeObjectURL(attempt.url);
  }
}

export function useStudioRecording(recordings?: Recording[]) {
  const [recorderMode, setRecorderMode] = useState<RecorderMode>('audio');
  const [phase, setPhase] = useState<Phase>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [signalLevel, setSignalLevel] = useState(0);
  const [micStatus, setMicStatus] = useState('');
  const [pending, setPending] = useState<Pending>();
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [added, setAdded] = useState<Recording[]>([]);
  const [deleted, setDeleted] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<string[]>([]);
  const [playback, setPlayback] = useState<string>();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const session = useRef<AbortController | null>(null);
  const active = useRef<Capture | undefined>(undefined);
  const phaseRef = useRef<Phase>('idle');
  const preview = useRef<Pending | undefined>(undefined);
  const attemptsRef = useRef<Attempt[]>([]);
  const savingRef = useRef(false);
  const deletingRef = useRef(new Set<string>());

  function move(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function finishAttempt(attempt: Attempt) {
    attemptsRef.current = [...attemptsRef.current, attempt];
    setAttempts(attemptsRef.current);
  }

  function resetAttempts() {
    if (phaseRef.current !== 'idle') return;
    releaseAttempts(attemptsRef.current);
    attemptsRef.current = [];
    setAttempts([]);
    setElapsedSec(0);
    setMicStatus('');
  }

  useEffect(() => {
    const lifetime = new AbortController();
    session.current = lifetime;
    return () => {
      lifetime.abort();
      if (active.current) releaseCapture(active.current);
      active.current = undefined;
      if (preview.current) URL.revokeObjectURL(preview.current.url);
      preview.current = undefined;
      releaseAttempts(attemptsRef.current);
    };
  }, []);

  const elapsedMs = (capture: Capture) => capture.end ?? (capture.start === undefined
    ? 0 : Math.min(maxMs, performance.now() - capture.start));

  function stopSession(reason: StopReason = 'manual') {
    const capture = active.current;
    if (!capture) return;
    switch (phaseRef.current) {
      case 'asking':
        active.current = undefined;
        move('idle');
        setMicStatus('Đã hủy yêu cầu micrô. Bạn vẫn có thể dùng đồng hồ.');
        break;
      case 'practice': {
        stopClock(capture);
        const duration = elapsedMs(capture) / 1000;
        setElapsedSec(duration);
        active.current = undefined;
        finishAttempt({kind: 'timer', duration});
        move('idle');
        setMicStatus(`${reason === 'time' ? 'Đã đạt 2 phút. ' : ''}Đã kết thúc lượt luyện không ghi âm.`);
        break;
      }
      case 'recording':
        capture.end = elapsedMs(capture);
        capture.reason = reason;
        stopClock(capture);
        window.clearInterval(capture.meter);
        setSignalLevel(0);
        setElapsedSec(elapsedMs(capture) / 1000);
        move('stopping');
        if (capture.recorder && capture.recorder.state !== 'inactive') capture.recorder.stop();
        break;
    }
  }

  function startClock(capture: Capture) {
    capture.start = performance.now();
    capture.clock = window.setInterval(() => setElapsedSec(elapsedMs(capture) / 1000), 100);
    capture.limit = window.setTimeout(() => stopSession('time'), maxMs);
  }

  async function startSession(title: string) {
    const signal = session.current?.signal;
    if (!signal || signal.aborted || phaseRef.current !== 'idle' || attemptsRef.current.length >= 2) return;
    setElapsedSec(0);
    const capture: Capture = {};
    if (recorderMode === 'timer-only') {
      active.current = capture;
      move('practice');
      startClock(capture);
      setMicStatus('Đang bấm giờ luyện nói, không bật micrô.');
      return;
    }
    const mimeType = supportedTypes.find(type => window.MediaRecorder?.isTypeSupported?.(type));
    if (!mimeType || !navigator.mediaDevices?.getUserMedia) {
      setMicStatus('Trình duyệt không hỗ trợ thu WebM/ogg hoặc không có micrô. Hãy chọn Chỉ bấm giờ.');
      return;
    }

    active.current = capture;
    move('asking');
    setMicStatus('Đang chờ quyền truy cập micrô…');
    const current = () => !signal.aborted && active.current === capture;
    function fail(message: string) {
      if (!current()) return;
      releaseCapture(capture);
      active.current = undefined;
      setSignalLevel(0);
      move('idle');
      setMicStatus(message);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      if (!current()) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      capture.stream = stream;
      const recorder = new MediaRecorder(stream, {mimeType, audioBitsPerSecond: 96_000});
      capture.recorder = recorder;
      const chunks: Blob[] = [];
      let bytes = 0;
      recorder.ondataavailable = ({data}) => {
        if (!current() || !data.size) return;
        bytes += data.size;
        if (bytes <= maxBytes) chunks.push(data);
        if (bytes >= maxBytes - 128 * 1024) stopSession('size');
      };
      recorder.onstop = () => {
        if (!current()) return;
        const duration = Math.max(1, Math.round(elapsedMs(capture) / 1000));
        const type = (recorder.mimeType || chunks[0]?.type || '').split(';')[0].toLowerCase();
        if (bytes > maxBytes || bytes <= 4 || !['audio/webm', 'audio/ogg'].includes(type)) {
          fail(bytes > maxBytes ? 'Bản thu vượt 4 MiB. Hãy thu ngắn hơn.' : 'Không tạo được bản thu WebM/ogg. Bạn vẫn có thể dùng đồng hồ.');
          return;
        }
        releaseCapture(capture);
        active.current = undefined;
        const blob = new Blob(chunks, {type});
        preview.current = {blob, duration, url: URL.createObjectURL(blob)};
        setPending(preview.current);
        setElapsedSec(elapsedMs(capture) / 1000);
        setSignalLevel(0);
        setLabel(`Lượt ${attemptsRef.current.length + 1} · ${title}`);
        move('preview');
        const limit = capture.reason === 'time' ? 'Đã đạt giới hạn 2 phút. '
          : capture.reason === 'size' ? 'Đã dừng gần giới hạn 4 MiB. ' : '';
        setMicStatus(`${limit}Hãy nghe lại rồi chọn lưu, giữ trong phiên hoặc bỏ bản thu.`);
      };
      recorder.onerror = () => fail('Không thu được âm thanh. Bạn vẫn có thể dùng đồng hồ.');
      recorder.start(250);
      move('recording');
      startClock(capture);
      setMicStatus('Âm thanh chỉ được gửi đến máy chủ cục bộ khi bạn bấm lưu.');

      // The meter is optional: failing to open an AudioContext must not interrupt capture.
      try {
        const context = new AudioContext();
        capture.context = context;
        const analyser = context.createAnalyser();
        analyser.fftSize = 256;
        context.createMediaStreamSource(stream).connect(analyser);
        void context.resume().catch(() => {});
        const samples = new Uint8Array(analyser.fftSize);
        capture.meter = window.setInterval(() => {
          if (!current() || context.state !== 'running') return;
          analyser.getByteTimeDomainData(samples);
          let peak = 0;
          for (const sample of samples) peak = Math.max(peak, Math.abs(sample - 128) / 128);
          setSignalLevel(peak > 0.025 ? Math.min(1, peak * 1.8) : 0);
        }, 80);
      } catch { /* Recording still works without signal monitoring. */ }
    } catch {
      fail('Không truy cập được micrô (hoặc bị từ chối). Bạn có thể dùng chế độ Chỉ bấm giờ.');
    }
  }

  function clearPreview(revokeUrl = true) {
    if (revokeUrl && preview.current) URL.revokeObjectURL(preview.current.url);
    preview.current = undefined;
    setPending(undefined);
    setElapsedSec(0);
    move('idle');
  }

  function keepRecording() {
    const take = preview.current;
    if (!take || savingRef.current) return;
    finishAttempt({kind: 'local', url: take.url, duration: take.duration});
    clearPreview(false); // The attempt now owns the preview URL.
    setMicStatus('Đã giữ bản thu trong phiên này, chưa lưu vào máy chủ.');
  }

  function discardRecording() {
    if (!preview.current || savingRef.current) return;
    clearPreview();
    setMicStatus('Đã bỏ bản thu chưa lưu.');
  }

  async function saveRecording() {
    const signal = session.current?.signal;
    const take = preview.current;
    if (!signal || !take || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setMicStatus('Đang lưu bản thu…');
    const query = new URLSearchParams({label: label.trim() || 'Bài luyện nói'});
    try {
      const {recording} = await outputRequest<{ recording: Recording }>(signal, `/recordings?${query}`, {
        method: 'POST', headers: {'Content-Type': take.blob.type}, body: take.blob,
      });
      if (signal.aborted) return;
      setAdded(items => [recording, ...items].slice(0, 50));
      finishAttempt({kind: 'saved', recordingId: recording.id, duration: take.duration});
      clearPreview();
      setMicStatus('Đã lưu bản thu.');
    } catch (error) {
      if (!signal.aborted) setMicStatus(error instanceof OutputError && error.status === 413
        ? 'Bản thu quá lớn. Bản nghe thử vẫn được giữ.'
        : 'Không lưu được bản thu. Bản nghe thử vẫn được giữ; hãy thử lại.');
    } finally {
      savingRef.current = false;
      if (!signal.aborted) setSaving(false);
    }
  }

  async function deleteRecording(recording: Recording) {
    const signal = session.current?.signal;
    if (!signal || deletingRef.current.has(recording.id) || !window.confirm(`Xóa bản thu “${recording.label}”?`)) return;
    deletingRef.current.add(recording.id);
    setDeleting([...deletingRef.current]);
    setMicStatus('Đang xóa bản thu…');
    try {
      await outputRequest<void>(signal, recordingPath(recording.id), {method: 'DELETE'});
      if (signal.aborted) return;
      setPlayback(id => id === recording.id ? undefined : id);
      setDeleted(ids => [...ids, recording.id]);
      setMicStatus('Đã xóa bản thu.');
    } catch {
      if (!signal.aborted) setMicStatus('Không xóa được bản thu. Hãy thử lại.');
    } finally {
      deletingRef.current.delete(recording.id);
      if (!signal.aborted) setDeleting([...deletingRef.current]);
    }
  }

  const speakingTakes = [...new Map([...(recordings ?? []), ...added].map(item => [item.id, item])).values()]
    .filter(item => !deleted.includes(item.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)).slice(0, 50);

  return {
    recorderMode, setRecorderMode, phase, elapsedSec, signalLevel, pending, micStatus, startSession, stopSession,
    label, setLabel, saving, saveRecording, keepRecording, discardRecording, attempts, resetAttempts,
    speakingTakes, deleting, playback, setPlayback, deleteRecording,
  };
}

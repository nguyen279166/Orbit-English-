import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, BookmarkPlus, Search } from 'lucide-react';
import { newCaptureCardSchema } from '@orbit/contracts';
import { prepareSavedCardAudio } from './components/VoicePicker';

const emptyDraft = { term: '', meaning: '', phonetic: '', exampleEn: '' };
const lookupFields = ['meaning', 'phonetic', 'exampleEn'] as const;
type Draft = typeof emptyDraft;
type LookupField = typeof lookupFields[number];
type DraftState = { values: Draft; edits: Partial<Record<LookupField, 'manual' | 'suggested' | 'generated'>> };
type Notice = { text: string; error?: boolean };
type LookupResult = Pick<Draft, LookupField> & { source: 'local' | 'online' | 'none'; generation?: 'generated' | 'unavailable'; generatedFields?: LookupField[] };

const emptyState: DraftState = { values: emptyDraft, edits: {} };
const draftKey = 'orbit:capture-draft:v1';
const geminiKey = 'orbit:capture-gemini';
const inputClass = 'w-full min-w-0 rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-raised)] px-3 py-2 text-sm text-[var(--oe-ink-primary)]';
const labelClass = 'block space-y-1.5 text-xs font-medium text-[var(--oe-ink-secondary)]';

function readDraft(): DraftState {
  try {
    const saved = JSON.parse(sessionStorage.getItem(draftKey) ?? 'null');
    if (saved && Object.keys(emptyDraft).every(key => typeof saved.values?.[key] === 'string')) {
      const { term, meaning, phonetic, exampleEn } = saved.values;
      return { values: { term, meaning, phonetic, exampleEn }, edits: saved.edits ?? {} };
    }
  } catch { /* The form still works if storage is unavailable. */ }
  return emptyState;
}

function lookupTerm(value: string) {
  const term = value.trim();
  const normalized = term.normalize('NFKC').replace(/’/g, "'").replace(/\s+/g, ' ');
  return term.length <= 120 && normalized.length <= 120 && /^[a-z]+(?:[ '-][a-z]+)*$/i.test(normalized) ? term : '';
}

function Status({ name, notice }: { name: string; notice?: Notice }) {
  return <p data-capture={name} role="status" className={`text-xs ${notice?.error ? 'text-[var(--oe-accent-warn)]' : 'text-[var(--oe-ink-secondary)]'}`}>
    {notice?.error && <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />}
    {notice?.text}
  </p>;
}

export default function Capture({ onStudyChanged }: { onStudyChanged: () => void }) {
  const [{ values: draft, edits }, setDraft] = useState(readDraft);
  const [lookupNotice, setLookupNotice] = useState<Notice>();
  const [onlinePending, setOnlinePending] = useState(false);
  const [useGemini, setUseGemini] = useState(() => {
    try { return localStorage.getItem(geminiKey) === 'enabled'; }
    catch { return false; }
  });
  const [completedTerm, setCompletedTerm] = useState('');
  const [saveNotice, setSaveNotice] = useState<Notice>();
  const [saving, setSaving] = useState(false);
  const lookupTimer = useRef<number>(undefined);
  const lookupRequest = useRef<AbortController | null>(null);
  const saveRequest = useRef<AbortController | null>(null);
  const termInput = useRef<HTMLInputElement>(null);
  const term = lookupTerm(draft.term);
  const waitingForDetails = !!term && (completedTerm !== term || onlinePending) && (!draft.phonetic.trim() || !draft.exampleEn.trim());

  useEffect(() => {
    try {
      if (Object.values(draft).some(Boolean)) sessionStorage.setItem(draftKey, JSON.stringify({ values: draft, edits }));
      else sessionStorage.removeItem(draftKey);
    } catch { /* Storage is optional. */ }
  }, [draft, edits]);

  function cancelLookup() {
    window.clearTimeout(lookupTimer.current);
    lookupRequest.current?.abort();
    lookupRequest.current = null;
  }

  async function runLookup(query: string, online: boolean) {
    if (saveRequest.current || !query) return;
    cancelLookup();
    const controller = new AbortController();
    lookupRequest.current = controller;
    setOnlinePending(online);
    setLookupNotice({ text: useGemini ? 'Đang tra từ điển; Gemini sẽ bổ sung nếu thiếu…' : online ? 'Đang tra từ điển online…' : 'Đang tra từ điển cục bộ…' });
    try {
      const response = await fetch('/api/v1/cards/lookup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ term: query, online, ...(useGemini ? {generate:true} : {}) }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(19000)]),
      });
      if (!response.ok) throw new Error('Lookup failed');
      const details: LookupResult = await response.json();
      if (controller.signal.aborted) return;
      setDraft(current => {
        if (lookupTerm(current.values.term) !== query) return current;
        const next = { values: { ...current.values }, edits: { ...current.edits } };
        for (const key of lookupFields) {
          const generated = details.generatedFields?.includes(key) ?? false;
          if ((!next.values[key] && !next.edits[key] || next.edits[key] === 'generated' && !generated) && typeof details[key] === 'string' && details[key]) {
            next.values[key] = details[key];
            next.edits[key] = generated ? 'generated' : 'suggested';
          }
        }
        return next;
      });
      const generated = details.generation === 'generated' ? ' Có gợi ý từ Gemini; hãy kiểm tra trước khi lưu.' :
        details.generation === 'unavailable' ? ' Gemini chưa bổ sung được. Hãy kiểm tra API key, kết nối hoặc hạn mức nếu lỗi tiếp diễn.' : '';
      const incomplete = !details.phonetic || !details.exampleEn ? ' Chưa có đủ phiên âm hoặc ví dụ. Bạn vẫn có thể điền thủ công.' : '';
      const dictionary = details.source === 'local' ? 'Gợi ý từ từ điển cục bộ.' : details.source === 'online' ? 'Gợi ý từ dịch vụ online.' : 'Không tìm thấy trong từ điển.';
      setLookupNotice({ text: dictionary + generated + incomplete });
    } catch {
      if (!controller.signal.aborted) setLookupNotice({ text: 'Chưa tra được từ. Bạn vẫn có thể điền thủ công.', error: true });
    } finally {
      if (lookupRequest.current === controller) {
        lookupRequest.current = null;
        setCompletedTerm(query);
        setOnlinePending(false);
      }
    }
  }

  useEffect(() => {
    if (term) lookupTimer.current = window.setTimeout(() => void runLookup(term, false), 300);
    return cancelLookup;
  }, [term, useGemini]);
  useEffect(() => () => saveRequest.current?.abort(), []);

  function applyGeminiPreference(enabled: boolean) {
    cancelLookup();
    setOnlinePending(false);
    setCompletedTerm('');
    setLookupNotice(undefined);
    setUseGemini(enabled);
  }

  useEffect(() => {
    const syncGeminiPreference = (event: StorageEvent) => {
      if (event.storageArea !== localStorage || (event.key !== geminiKey && event.key !== null)) return;
      const enabled = localStorage.getItem(geminiKey) === 'enabled';
      if (enabled !== useGemini) applyGeminiPreference(enabled);
    };
    window.addEventListener('storage', syncGeminiPreference);
    return () => window.removeEventListener('storage', syncGeminiPreference);
  }, [useGemini]);

  function editField(key: keyof Draft, value: string) {
    if (key === 'term' && lookupTerm(value) !== term) {
      cancelLookup();
      setOnlinePending(false);
      setCompletedTerm('');
      setLookupNotice(undefined);
    }
    setSaveNotice(undefined);
    setDraft(current => {
      const next = { values: { ...current.values, [key]: value }, edits: { ...current.edits } };
      if (key === 'term' && lookupTerm(value) !== lookupTerm(current.values.term)) {
        for (const field of lookupFields) {
          if (next.edits[field] === 'suggested' || next.edits[field] === 'generated') next.values[field] = '';
          if (!next.values[field]) delete next.edits[field];
        }
      } else if (key === 'meaning' || key === 'phonetic' || key === 'exampleEn') {
        next.edits[key] = 'manual';
      }
      return next;
    });
  }

  async function saveCard(event: FormEvent, skipLookup = false) {
    event.preventDefault();
    if (saveRequest.current || (!skipLookup && waitingForDetails)) return;
    const body = {
      term: draft.term.trim(), meaning: draft.meaning.trim(), phonetic: draft.phonetic.trim() || undefined,
      exampleEn: draft.exampleEn.trim() || undefined,
    };
    if (!newCaptureCardSchema.safeParse(body).success) {
      setSaveNotice({ text: 'Hãy điền từ/cụm từ và nghĩa, rồi kiểm tra giới hạn ký tự của các trường.', error: true });
      return;
    }
    cancelLookup();
    setCompletedTerm(term);
    setOnlinePending(false);
    setLookupNotice(undefined);
    const controller = new AbortController();
    saveRequest.current = controller;
    setSaving(true);
    setSaveNotice({ text: 'Đang lưu thẻ…' });
    try {
      const response = await fetch('/api/v1/cards/capture', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      });
      if (controller.signal.aborted) return;
      if (response.status === 409) {
        setSaveNotice({ text: 'Thẻ này đã tồn tại. Nội dung nhập vẫn còn.', error: true });
        return;
      }
      if (response.status === 400) {
        setSaveNotice({ text: 'Dữ liệu thẻ không hợp lệ. Hãy kiểm tra các trường rồi thử lại.', error: true });
        return;
      }
      if (response.status !== 201) throw new Error('Capture failed');
      const { card } = await response.json();
      if (controller.signal.aborted) return;
      if (typeof card?.id !== 'string' || !card.id) throw new Error('Unconfirmed card');
      setDraft(emptyState);
      setSaveNotice({ text: 'Đã lưu thẻ. Bạn có thể xem thẻ trong Ôn thẻ.' });
      prepareSavedCardAudio(body.term,body.exampleEn);
      void Promise.resolve().then(onStudyChanged).catch(error => console.error('Could not refresh study progress', error));
    } catch {
      if (!controller.signal.aborted) setSaveNotice({ text: 'Chưa xác nhận được việc lưu thẻ. Nội dung nhập vẫn còn; hãy kiểm tra Ôn thẻ trước khi thử lại.', error: true });
    } finally {
      saveRequest.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  useEffect(() => {
    if (!saving && saveNotice && !saveNotice.error && !draft.term) termInput.current?.focus({ preventScroll: true });
  }, [saving, saveNotice, draft.term]);

  return (
    <section aria-labelledby="capture-heading" className="oe-panel mx-auto max-w-3xl space-y-5 rounded-md p-5 sm:p-6">
      <header className="space-y-1.5 border-b border-[var(--oe-border-grid)] pb-4">
        <h1 id="capture-heading" className="font-display text-lg font-bold text-[var(--oe-ink-primary)]">Nhặt từ</h1>
        <p className="text-xs text-[var(--oe-ink-secondary)]">Lưu từ hoặc cụm từ bạn gặp khi nghe, đọc hay học ở bất cứ đâu. Chỉ cần điền từ và nghĩa để tạo thẻ.</p>
      </header>

      <form data-capture="form" onSubmit={saveCard} className="space-y-3">
        <fieldset disabled={saving} className="min-w-0 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className={labelClass}>Từ hoặc cụm từ tiếng Anh
              <input ref={termInput} data-capture="term" lang="en" autoComplete="off" required maxLength={120} value={draft.term} onChange={event => editField('term', event.target.value)} className={inputClass} />
            </label>
            <label className={labelClass}>Nghĩa tiếng Việt
              <input data-capture="meaning" required maxLength={240} value={draft.meaning} onChange={event => editField('meaning', event.target.value)} className={inputClass} />
            </label>
          </div>

          <div className="space-y-2 rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-3">
            <p id="capture-lookup-info" className="text-xs text-[var(--oe-ink-secondary)]">Mặc định tra từ điển cục bộ. Nếu bấm tra online, chỉ từ/cụm từ được gửi tới Free Dictionary API và MyMemory khi không có trong từ điển cục bộ.</p>
            <button type="button" data-capture="lookup-online" aria-describedby="capture-lookup-info" disabled={!term || onlinePending} onClick={() => void runLookup(term, true)} className="inline-flex items-center gap-1.5 rounded border border-[var(--oe-border-strong)] bg-[var(--oe-bg-raised)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--oe-bg-hover)] disabled:opacity-50">
              <Search className="h-3.5 w-3.5 text-[var(--oe-accent-cobalt)]" aria-hidden="true" /> Tra online
            </button>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={useGemini} aria-describedby="capture-gemini-info" onChange={event => {
                const enabled = event.target.checked;
                applyGeminiPreference(enabled);
                try { localStorage.setItem(geminiKey, enabled ? 'enabled' : 'disabled'); } catch { /* Optional preference. */ }
              }} />
              Tự sinh bằng Gemini
            </label>
            <p id="capture-gemini-info" className="text-xs text-[var(--oe-ink-secondary)]">Khi bật, Orbit gửi từ/cụm từ đến Google để bổ sung IPA hoặc ví dụ còn thiếu. Google có thể dùng dữ liệu ở gói miễn phí để cải thiện sản phẩm; đừng nhập nội dung nhạy cảm. Cần cấu hình API key ở backend.</p>
            <Status name="lookup-status" notice={lookupNotice} />
          </div>

          <label className={labelClass}>Phiên âm IPA (tùy chọn)
            <input data-capture="phonetic" maxLength={120} value={draft.phonetic} onChange={event => editField('phonetic', event.target.value)} className={inputClass} />
          </label>
          <label className={labelClass}>Ví dụ tiếng Anh (tùy chọn)
            <textarea data-capture="example" lang="en" rows={2} maxLength={400} value={draft.exampleEn} onChange={event => editField('exampleEn', event.target.value)} className={inputClass} />
          </label>

          <button data-capture="save" type="submit" disabled={waitingForDetails} className="inline-flex items-center gap-1.5 rounded bg-[var(--oe-accent-signal)] px-3.5 py-2 text-xs font-semibold text-[var(--oe-accent-signal-ink)] hover:bg-[var(--oe-accent-signal-hover)] disabled:opacity-50">
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" /> Lưu thẻ
          </button>
          {waitingForDetails && <button type="button" disabled={!draft.meaning.trim()} onClick={event => void saveCard(event, true)} className="ml-3 text-xs underline disabled:opacity-50">Lưu ngay, không chờ gợi ý</button>}
        </fieldset>
        <Status name="save-status" notice={saveNotice} />
      </form>
    </section>
  );
}

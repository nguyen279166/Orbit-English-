import {useEffect, useRef, useState} from 'react';
import {generatedLessonSchema, lessonGenerationSchema, lessonSourceUrlSchema, type GeneratedLesson} from '@orbit/contracts';
import {json, request} from '../api';
import {DiscoverArticles} from './DiscoverArticles';

const button = 'oe-panel rounded px-3 py-2 text-sm font-medium disabled:opacity-50';
const field = 'block w-full rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-2 text-sm';

export function CreateLesson({onSaved}:{onSaved:(id:string) => Promise<void>}) {
  const [open,setOpen] = useState(false);
  const [discoverOpen,setDiscoverOpen] = useState(false);
  const [excerpt,setExcerpt] = useState('');
  const [level,setLevel] = useState<'B1'|'B2'>('B1');
  const [url,setUrl] = useState('');
  const [review,setReview] = useState(false);
  const [preview,setPreview] = useState<{lesson:GeneratedLesson;id:string}>();
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [sourceSelected,setSourceSelected] = useState(0);
  const excerptField = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<AbortController|null>(null);
  useEffect(() => () => pending.current?.abort(),[]);
  useEffect(() => { if (sourceSelected) excerptField.current?.focus(); },[sourceSelected]);
  const input = lessonGenerationSchema.safeParse({excerpt,level,consent:true});
  const source = lessonSourceUrlSchema.safeParse(url.trim());
  function resetPreview() { setReview(false); setPreview(undefined); setMessage(''); }

  async function generate() {
    if (!input.success || !review || pending.current) return;
    const abort = new AbortController();
    pending.current = abort;
    setBusy(true); setPreview(undefined); setMessage('Đang tạo bài học…');
    try {
      const {lesson} = await request<{lesson:unknown}>('lessons/generate',{
        ...json(input.data),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(30_000)]),
      });
      if (abort.signal.aborted) return;
      setPreview({lesson:generatedLessonSchema.parse(lesson),id:crypto.randomUUID()});
      setReview(false); setMessage('Đã tạo bản xem trước. Bài chưa được lưu.');
    } catch (err) {
      if (!abort.signal.aborted) {
        const status = (err as {status?:number}).status;
        setMessage(status === 429 ? 'Gemini đang bận hoặc đã chạm giới hạn. Thử lại sau.' : status === 503
          ? 'Chưa cấu hình Gemini. Bạn vẫn có thể học các bài đã lưu.' : 'Chưa tạo được bài có dẫn chứng phù hợp. Thử lại hoặc chọn đoạn khác.');
      }
    } finally { pending.current = null; if (!abort.signal.aborted) setBusy(false); }
  }

  async function save() {
    if (!preview || !source.success || !input.success || pending.current) return;
    const abort = new AbortController();
    pending.current = abort;
    setBusy(true); setMessage('Đang lưu bài…');
    try {
      const {slug} = await request<{slug:string}>('lessons',{
        ...json({id:preview.id,excerpt:input.data.excerpt,level,sourceUrl:source.data,lesson:preview.lesson}),
        signal:AbortSignal.any([abort.signal,AbortSignal.timeout(8000)]),
      });
      if (abort.signal.aborted) return;
      await onSaved(slug);
      if (abort.signal.aborted) return;
      resetPreview(); setOpen(false); setExcerpt(''); setUrl(''); setMessage('Đã lưu bài vào thư viện.');
    } catch { if (!abort.signal.aborted) setMessage('Chưa xác nhận được bài đã lưu. Giữ nguyên nội dung và bấm Lưu bài lại.'); }
    finally { pending.current = null; if (!abort.signal.aborted) setBusy(false); }
  }

  return <section className="oe-library-tools" aria-label="Công cụ tạo và tìm bài">
    <button type="button" className={button} aria-expanded={discoverOpen} onClick={() => setDiscoverOpen(!discoverOpen)}>Khám phá</button>
    <button type="button" className={button} disabled={busy} aria-expanded={open} onClick={() => {setOpen(!open); setMessage('');}}>Tạo bài học từ văn bản</button>
    <DiscoverArticles open={discoverOpen} sourceLocked={busy} onUseSource={selected => {
      if (pending.current) return;
      if (url !== selected && excerpt.trim()) {
        if (!window.confirm('Đổi nguồn sẽ xóa đoạn văn hiện tại và bản xem trước (nếu có). Tiếp tục?')) return;
        setExcerpt(''); resetPreview();
      }
      setUrl(selected); setOpen(true); setSourceSelected(v => v + 1); setMessage('Đã điền link nguồn. Hãy dán đoạn văn từ bài bạn chọn.');
    }} />
    {open && <div className="oe-library-tool-body space-y-3">
      <p className="text-sm">Dán đoạn tiếng Anh được phép sử dụng. URL chỉ để mở lại nguồn; Orbit không đọc nội dung từ link.</p>
      <fieldset disabled={busy} className="space-y-2 min-w-0">
        <label className="block text-sm">Đoạn văn nguồn (80–6.000 ký tự)
          <textarea ref={excerptField} lang="en" spellCheck={false} className={field} rows={5} maxLength={6000} value={excerpt} onChange={e => {setExcerpt(e.target.value); resetPreview();}} />
        </label>
        <label className="block text-sm">Trình độ bài học
          <select className={`${field} max-w-32`} value={level} onChange={e => {setLevel(e.target.value === 'B2' ? 'B2' : 'B1'); resetPreview();}}><option>B1</option><option>B2</option></select>
        </label>
        <label className="block text-sm">URL nguồn (không bắt buộc)
          <input className={field} type="url" spellCheck={false} maxLength={1500} value={url} onChange={e => {if (preview) setPreview({...preview,id:crypto.randomUUID()}); setUrl(e.target.value);}} />
        </label>
        {!source.success && <p className="text-sm">Nhập URL http hoặc https hợp lệ, không chứa thông tin đăng nhập.</p>}
        {!review && !preview && <button className={button} type="button" disabled={!input.success} onClick={() => setReview(true)}>Xem nội dung sẽ gửi</button>}
      </fieldset>
      {review && input.success && <section className="space-y-2 rounded border border-[var(--oe-border-grid)] p-3">
        <h2 className="font-semibold">Xác nhận gửi Gemini</h2>
        <p className="text-sm">Chỉ gửi đoạn văn sau và mức {level}, không gửi URL. Google có thể dùng dữ liệu gói miễn phí để cải thiện sản phẩm. Đừng gửi nội dung riêng tư hoặc bí mật.</p>
        <blockquote lang="en" className="max-h-48 overflow-y-auto whitespace-pre-wrap [overflow-wrap:anywhere] text-sm">{input.data.excerpt}</blockquote>
        <button type="button" disabled={busy} className={button} onClick={generate}>Đồng ý và tạo bằng Gemini</button>
      </section>}
      {preview && <section className="space-y-2 rounded border border-[var(--oe-border-grid)] p-3 [overflow-wrap:anywhere]">
        <h2 className="font-semibold">Xem trước bài học</h2>
        <label className="block text-sm">Tiêu đề bài
          <input className={field} disabled={busy} maxLength={120} value={preview.lesson.title} onChange={e => setPreview({...preview,id:crypto.randomUUID(),lesson:{...preview.lesson,title:e.target.value}})} />
        </label>
        <p lang="en" className="whitespace-pre-wrap">{preview.lesson.reading}</p>
        <details><summary>Xem câu hỏi và đáp án ({preview.lesson.questions.length})</summary>
          <ol className="list-decimal pl-6">{preview.lesson.questions.map(q => <li key={q.prompt} className="py-2"><span lang="en">{q.prompt}</span><p lang="en">{q.options[q.correctIndex]}</p><p>{q.explanationVi}</p><blockquote lang="en">“{q.evidence}”</blockquote></li>)}</ol>
        </details>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || !source.success || !preview.lesson.title.trim()} className={button} onClick={save}>Lưu bài</button>
          <button type="button" disabled={busy} className={button} onClick={resetPreview}>Bỏ bản xem trước</button>
        </div>
      </section>}
    </div>}
    {message && <p className="oe-library-tool-body text-sm" role="status">{message}</p>}
  </section>;
}

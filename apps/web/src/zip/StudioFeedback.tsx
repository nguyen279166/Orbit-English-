import { writingFeedbackSchema } from '@orbit/contracts';
import {saveWritingFocus,usePracticeMemory} from './practice-memory';
import { useEffect, useId, useRef, useState } from 'react';
import { json, sameWriting, type WritingContent } from './studio-api.js';

type Feedback = ReturnType<typeof writingFeedbackSchema.parse>;

const buttonClass = 'px-2.5 py-1 text-xs rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-raised)] text-[var(--oe-ink-primary)] disabled:opacity-45';
const unavailable = 'Hiện không nhận được nhận xét AI. Bạn vẫn có thể viết và lưu bài; hãy thử lại sau.';

export default function StudioFeedback({text, prompt, loadingDraft}: WritingContent & {loadingDraft: boolean}) {
  const {writingFocus} = usePracticeMemory();
  const [focusInput,setFocusInput] = useState<string>();
  const [focusStatus,setFocusStatus] = useState('');
  const headingId = useId();
  const consentId = useId();
  const openButton = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<WritingContent>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<(WritingContent & {feedback: Feedback})>();
  const canRequest = !loadingDraft && !!text.trim() && !pending;
  const previewIsCurrent = preview !== undefined && sameWriting(preview,{text,prompt}) && canRequest;
  const olderDraft = result !== undefined && !sameWriting(result,{text,prompt});

  useEffect(() => () => {
    activeRequest.current?.abort();
    activeRequest.current = null;
  }, []);

  async function confirmSend() {
    if (!previewIsCurrent || activeRequest.current) return;
    const submitted = preview;
    const request = new AbortController();
    activeRequest.current = request;
    setPreview(undefined);
    setPending(true);
    setError('');
    setResult(undefined);
    statusRef.current?.focus();
    try {
      const response = await fetch('/api/v1/output/writing-feedback', {
        ...json('POST', {...submitted, consent: true}),
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(25_000)]),
      });
      const body = await response.json().catch(() => null);
      if (activeRequest.current !== request) return;
      if (response.status === 503) {
        setError('Nhận xét AI chưa được cấu hình. Bạn vẫn có thể viết và lưu bài bình thường.');
      } else if (response.status === 429) {
        setError(body?.error === 'FEEDBACK_BUSY'
          ? 'Đang có một yêu cầu nhận xét khác. Hãy đợi rồi thử lại.'
          : 'Đã chạm giới hạn yêu cầu nhận xét AI. Hãy thử lại sau.');
      } else if (!response.ok) {
        setError(unavailable);
      } else {
        const parsed = writingFeedbackSchema.safeParse(body?.feedback);
        if (parsed.success) setResult({...submitted, feedback: parsed.data});
        else setError(unavailable);
      }
    } catch {
      if (activeRequest.current === request) setError(unavailable);
    } finally {
      if (activeRequest.current === request) {
        activeRequest.current = null;
        setPending(false);
      }
    }
  }

  const status = pending ? 'Đang chờ nhận xét AI…' : error || (result
    ? olderDraft ? 'Nhận xét cho bản thảo cũ hoặc đề bài trước đó.' : 'Nhận xét cho bản thảo hiện tại.'
    : '');

  return (
    <section data-output="feedback" aria-labelledby={headingId} className="border-t border-[var(--oe-border-grid)] pt-4 space-y-3 text-sm text-[var(--oe-ink-secondary)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id={headingId} className="font-display font-bold text-[var(--oe-ink-primary)]">Nhận xét bài viết bằng AI</h3>
          <p className="text-xs text-[var(--oe-ink-muted)]">Tùy chọn · Gợi ý để tự sửa, không phải điểm số.</p>
        </div>
        <button ref={openButton} type="button" data-output="request-feedback" aria-controls={consentId} aria-expanded={preview !== undefined}
          disabled={!canRequest} onClick={() => setPreview({text,prompt})} className={buttonClass}>
          {preview !== undefined && !previewIsCurrent ? 'Xem lại nội dung gửi' : 'Nhận góp ý'}
        </button>
      </div>

      <div id={consentId} data-output="feedback-consent" hidden={preview === undefined} className="space-y-2 rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-3">
        <h4 className="font-semibold">Xác nhận gửi lần này</h4>
        <p>Orbit chỉ gửi đề bài và bản thảo bên dưới đến Gemini của Google, không gửi bản sửa đã lưu hoặc bản thu.</p>
        <p>Ở gói miễn phí, Google có thể sử dụng nội dung đã gửi để cải thiện sản phẩm. Đừng gửi thông tin cá nhân, nội dung mật hoặc dữ liệu nhạy cảm.</p>
        {previewIsCurrent ? (
          <dl className="space-y-1">
            <dt className="font-semibold">Đề bài sẽ gửi</dt>
            <dd data-output="feedback-prompt" className="whitespace-pre-wrap [overflow-wrap:anywhere]">{preview.prompt.trim() ? preview.prompt : '(Không có đề — chỉ nhận xét cách viết)'}</dd>
            <dt className="font-semibold">Bản thảo sẽ gửi</dt>
            <dd data-output="feedback-preview" lang="en" tabIndex={0} aria-label="Bản thảo sẽ gửi" className="max-h-48 overflow-y-auto whitespace-pre-wrap [overflow-wrap:anywhere] bg-[var(--oe-bg-raised)] rounded p-2">{preview.text}</dd>
          </dl>
        ) : preview !== undefined && <p role="status">Bản thảo hoặc đề bài đã thay đổi. Hãy xem lại nội dung trước khi gửi.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" data-output="cancel-feedback" onClick={() => { setPreview(undefined); openButton.current?.focus(); }} className={buttonClass}>Không gửi</button>
          <button type="button" data-output="confirm-feedback" disabled={!previewIsCurrent} onClick={() => void confirmSend()} className={buttonClass}>Đồng ý gửi đến Google</button>
        </div>
      </div>

      <p ref={statusRef} role="status" tabIndex={-1} data-output="feedback-status" data-older-draft={olderDraft || undefined}
        className={olderDraft || error ? 'font-semibold text-[var(--oe-accent-warn)]' : undefined}>{status}</p>
      <div className="space-y-2">
        <label className="block">Một lỗi muốn tránh ở bài sau
          <textarea rows={2} spellCheck={false} maxLength={500} value={focusInput ?? writingFocus} onChange={e => {setFocusInput(e.target.value);setFocusStatus('');}}
            className="block w-full rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-2" />
        </label>
        <button type="button" className={buttonClass} onClick={() => {const saved = saveWritingFocus(focusInput ?? writingFocus);setFocusInput(undefined);setFocusStatus(saved ? 'Đã lưu trên trình duyệt.' : 'Chỉ giữ được đến khi tải lại.');}}>Lưu mục tiêu viết</button>
        <p role="status">{focusStatus}</p>
      </div>
      {result && (
        <div data-output="feedback-result" className="space-y-3 [overflow-wrap:anywhere]">
          <dl className="space-y-2">
            <div><dt className="font-semibold">Tóm tắt</dt><dd>{result.feedback.summary}</dd></div>
            <div><dt className="font-semibold">Đáp ứng đề bài</dt><dd>{result.feedback.taskResponse}</dd></div>
            <div><dt className="font-semibold">Mạch lạc</dt><dd>{result.feedback.coherence}</dd></div>
          </dl>
          <h4 className="font-semibold">Chỗ nên sửa trước</h4>
          {result.feedback.priorities.length ? (
            <ol className="space-y-2">
              {result.feedback.priorities.map(({quote, suggestion, reason}, index) => (
                <li key={index} className="space-y-1 rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-3">
                  <p>Bản gốc: <q lang="en" className="whitespace-pre-wrap">{quote}</q></p>
                  <p>Gợi ý: <span lang="en" className="whitespace-pre-wrap">{suggestion}</span></p>
                  <p>Lý do: {reason}</p>
                  <button type="button" className={buttonClass} onClick={() => {setFocusInput(reason.slice(0,500));setFocusStatus('Chỉnh lại thành lời nhắc của bạn rồi bấm lưu.');}}>Dùng gợi ý này làm mục tiêu</button>
                </li>
              ))}
            </ol>
          ) : <p>Không có đoạn cụ thể cần ưu tiên sửa.</p>}
        </div>
      )}
    </section>
  );
}

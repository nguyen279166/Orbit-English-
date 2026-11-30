import {useEffect, useRef, useState, type FormEvent} from 'react';
import {articleSearchResultSchema, articleSearchSchema, articleUrl} from '@orbit/contracts';
import {json, request} from '../api';

type Articles = ReturnType<typeof articleSearchResultSchema.parse>['articles'];
const button = 'oe-panel rounded px-3 py-2 text-sm font-medium disabled:opacity-50';

export function DiscoverArticles({onUseSource,sourceLocked}:{onUseSource:(url:string) => void;sourceLocked:boolean}) {
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState('');
  const [result,setResult] = useState<{query:string;articles:Articles}>();
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const pending = useRef<AbortController|null>(null);
  useEffect(() => () => pending.current?.abort(),[]);
  const input = articleSearchSchema.safeParse({query});

  async function search(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!input.success || pending.current) return;
    const abort = new AbortController();
    pending.current = abort;
    setBusy(true); setResult(undefined); setMessage('Đang tìm bài…');
    try {
      const raw = await request<unknown>('lessons/search',{
        ...json(input.data),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(8000)]),
      });
      if (abort.signal.aborted) return;
      const {articles} = articleSearchResultSchema.parse(raw);
      setResult({query:input.data.query,articles});
      setMessage(articles.length ? `Tìm thấy ${articles.length} kết quả.` : 'Không tìm thấy bài. Thử tiêu đề ngắn hơn hoặc đổi từ khóa.');
    } catch (err) {
      if (!abort.signal.aborted) setMessage((err as {status?:number}).status === 429
        ? 'Tìm kiếm đang bận. Hãy thử lại sau.' : 'Chưa tìm được bài trên Wikipedia. Bạn vẫn có thể dán đoạn văn để tạo bài.');
    } finally {
      pending.current = null;
      if (!abort.signal.aborted) setBusy(false);
    }
  }

  return <div className="space-y-3">
    <button type="button" className={button} aria-expanded={open} onClick={() => setOpen(!open)}>Khám phá</button>
    {open && <section className="space-y-3 rounded border border-[var(--oe-border-grid)] p-3 [overflow-wrap:anywhere]">
      <h2 className="font-semibold">Tìm bài đọc trên Wikipedia tiếng Anh</h2>
      <form onSubmit={search} className="space-y-2">
        <label className="block text-sm">Tiêu đề hoặc từ khóa
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} spellCheck={false} autoComplete="off" maxLength={180} disabled={busy}
            placeholder="Ví dụ: urban trees, database indexing"
            className="block w-full rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] p-2 text-sm" />
        </label>
        <p className="text-sm">Khi bấm Tìm bài, Orbit chỉ gửi cụm tìm kiếm đến Wikipedia, không gửi dữ liệu học hay dùng Gemini.</p>
        <button className={button} disabled={!input.success || busy} type="submit">Tìm bài</button>
      </form>
      <p role="status" className="text-sm">{message}</p>
      {!!result?.articles.length && <>
        <p className="text-sm">Kết quả cho “{result.query}”. Mở bài, chọn đoạn được phép dùng rồi dán vào ô Đoạn văn nguồn.</p>
        <ul className="space-y-2">{result.articles.map(article => {
          const url = articleUrl(article.id);
          return <li key={article.id} className="rounded border border-[var(--oe-border-grid)] p-3 space-y-2">
            <a lang="en" className="block font-medium underline" href={url} target="_blank" rel="noopener noreferrer">{article.title}</a>
            {article.description && <p lang="en" className="text-sm">{article.description}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs">Wikipedia tiếng Anh</span>
              <button type="button" disabled={sourceLocked} className={button} onClick={() => onUseSource(url)}>Dùng link này</button>
            </div>
          </li>;
        })}</ul>
      </>}
    </section>}
  </div>;
}

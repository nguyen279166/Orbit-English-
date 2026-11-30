import { useCallback, useEffect, useRef, useState } from 'react';
import { writingPrompt } from '@orbit/contracts';
import { json, OutputError, outputRequest, sameWriting } from './studio-api.js';
import type { Draft, OutputState, Recording, Revision, WritingContent } from './studio-api.js';

const sessionKey = 'orbit:output:unsaved:v1';
type LocalDraft = WritingContent & { version: number | null };

function readUnsaved(): LocalDraft | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null');
    return typeof saved?.text === 'string' && (saved.version === null || Number.isInteger(saved.version))
      ? {...saved,prompt:typeof saved.prompt === 'string' ? saved.prompt : writingPrompt.prompt} : null;
  } catch { return null; }
}

function rememberDraft(local: LocalDraft | null) {
  try {
    if (local) sessionStorage.setItem(sessionKey, JSON.stringify(local));
    else sessionStorage.removeItem(sessionKey);
  } catch { /* The editor remains usable without storage. */ }
}

export function useStudioWriting() {
  const [initial] = useState(readUnsaved);
  const [content, setContent] = useState<WritingContent>(() => ({text:initial?.text ?? '',prompt:initial?.prompt ?? writingPrompt.prompt}));
  const [base, setBase] = useState<Draft>();
  const [conflict, setConflict] = useState<{ draft?: Draft }>();
  const [refreshing, setRefreshing] = useState(false);
  const [conflictStatus, setConflictStatus] = useState('');
  const [draftStatus, setDraftStatus] = useState('Đang tải bản nháp…');
  const [savingDraft, setSavingDraft] = useState(false);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [selectedRevision, setSelectedRevision] = useState('');
  const [revisionStatus, setRevisionStatus] = useState('');
  const [savingRevision, setSavingRevision] = useState(false);
  const [recordings, setRecordings] = useState<Recording[]>();
  const [loadStatus, setLoadStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const lifetime = useRef<AbortController | null>(null);
  const contentRef = useRef(content);
  const pendingLocal = useRef(initial);
  const draftRequest = useRef(false);
  const failedDraft = useRef<WritingContent | undefined>(undefined);
  const revisionRequest = useRef(false);
  const revisionAttempts = useRef(new Map<string, string>());
  const autosave = useRef<number | undefined>(undefined);

  const load = useCallback(async (signal: AbortSignal) => {
    setLoadStatus('loading');
    try {
      const state = await outputRequest<OutputState>(signal);
      if (signal.aborted) return;
      const local = pendingLocal.current;
      setBase(state.draft);
      setRevisions(state.revisions);
      setSelectedRevision(state.revisions[0]?.id ?? '');
      setRecordings(state.recordings);
      if (!local || sameWriting(local,state.draft)) {
        contentRef.current = state.draft;
        setContent(state.draft);
        pendingLocal.current = null;
        rememberDraft(null);
        setDraftStatus('Đã tải bản nháp.');
      } else if (local.version !== state.draft.version && (local.version !== null || state.draft.text || state.draft.prompt !== writingPrompt.prompt)) {
        setConflict({draft: state.draft});
        setDraftStatus('Đã tạm dừng tự động lưu.');
      } else {
        pendingLocal.current = {...local, version: state.draft.version};
        rememberDraft(pendingLocal.current);
        setDraftStatus('Đang chờ tự động lưu…');
      }
      setLoadStatus('ready');
    } catch {
      if (signal.aborted) return;
      setLoadStatus('error');
      setDraftStatus('Bạn có thể viết tiếp trong tab này rồi thử tải lại.');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    void load(controller.signal);
    return () => {
      controller.abort();
      window.clearTimeout(autosave.current);
    };
  }, [load]);

  const syncLocal = useCallback((value: WritingContent, origin: Draft | undefined, blocked = false) => {
    pendingLocal.current = origin && !blocked && !draftRequest.current && sameWriting(origin,value)
      ? null : {...value, version: blocked ? pendingLocal.current?.version ?? null
        : origin?.version ?? pendingLocal.current?.version ?? null};
    rememberDraft(pendingLocal.current);
  }, []);

  function updateContent(value: WritingContent) {
    failedDraft.current = undefined;
    contentRef.current = value;
    setContent(value);
    syncLocal(value, base, Boolean(conflict));
    if (!conflict) setDraftStatus(!base ? 'Đang giữ nội dung chưa đồng bộ.'
      : draftRequest.current ? 'Đang lưu; có thay đổi mới.'
        : sameWriting(base,value) ? 'Đã lưu bản nháp.' : 'Đang chờ tự động lưu…');
  }

  const persistDraft = useCallback(async (origin: Draft) => {
    window.clearTimeout(autosave.current);
    const signal = lifetime.current?.signal;
    const {text,prompt} = contentRef.current;
    const value = {text,prompt};
    if (!signal || signal.aborted || draftRequest.current || sameWriting(origin,value)) return;
    draftRequest.current = true;
    setSavingDraft(true);
    setDraftStatus('Đang lưu bản nháp…');
    try {
      const {draft} = await outputRequest<{ draft: Draft }>(signal, '/draft', json('PUT', {...value, version: origin.version}));
      if (signal.aborted) return;
      draftRequest.current = false;
      setBase(draft);
      syncLocal(contentRef.current, draft);
      setDraftStatus(sameWriting(contentRef.current,draft) ? 'Đã lưu bản nháp.' : 'Đang chờ tự động lưu…');
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof OutputError && error.status === 409) {
        setConflict({draft: error.draft});
        setConflictStatus('');
        setDraftStatus('Đã tạm dừng tự động lưu.');
      } else {
        failedDraft.current = value;
        setDraftStatus('Không lưu được bản nháp. Nội dung vẫn được giữ; hãy thử lại.');
      }
    } finally {
      draftRequest.current = false;
      if (!signal.aborted) setSavingDraft(false);
    }
  }, [syncLocal]);

  // Do not loop on a network error. A new edit, newer server base, or explicit retry can save again.
  useEffect(() => {
    if (base && !conflict && !savingDraft && !sameWriting(base,content) && !(failedDraft.current && sameWriting(content,failedDraft.current))) {
      autosave.current = window.setTimeout(() => void persistDraft(base), 700);
      return () => window.clearTimeout(autosave.current);
    }
  }, [base, conflict, savingDraft, content, persistDraft]);

  async function refreshConflict() {
    const signal = lifetime.current?.signal;
    if (!signal || !conflict || refreshing) return;
    setRefreshing(true);
    setConflictStatus('Đang tải bản máy chủ…');
    try {
      const {draft} = await outputRequest<OutputState>(signal);
      if (signal.aborted) return;
      setConflict({draft});
      setConflictStatus('');
    } catch {
      if (!signal.aborted) {
        setConflict({});
        setConflictStatus('Không tải được bản máy chủ. Nội dung đang viết vẫn được giữ; hãy thử lại.');
      }
    } finally {
      if (!signal.aborted) setRefreshing(false);
    }
  }

  function resolveConflict(useServer: boolean) {
    const draft = conflict?.draft;
    if (!draft || refreshing) return;
    setBase(draft);
    setConflict(undefined);
    if (useServer) {
      contentRef.current = draft;
      setContent(draft);
    }
    syncLocal(contentRef.current, draft);
    if (sameWriting(contentRef.current,draft)) setDraftStatus('Đang dùng bản nháp trên máy chủ.');
    else void persistDraft(draft);
  }

  async function saveRevision() {
    const signal = lifetime.current?.signal;
    const {text,prompt} = contentRef.current;
    const value = JSON.stringify([text,prompt]);
    if (!signal || !base || !text.trim() || revisionRequest.current) return;
    revisionRequest.current = true;
    setSavingRevision(true);
    setRevisionStatus('Đang lưu bản sửa…');
    try {
      const id = revisionAttempts.current.get(value) ?? crypto.randomUUID();
      revisionAttempts.current.set(value, id);
      const {revision} = await outputRequest<{ revision: Revision }>(signal, '/revisions', json('POST', {id,text,prompt}));
      if (signal.aborted) return;
      revisionAttempts.current.delete(value);
      setRevisions(items => [revision, ...items.filter(item => item.id !== revision.id)].slice(0, 50));
      setSelectedRevision(revision.id);
      setRevisionStatus('Đã lưu bản sửa để đối chiếu.');
    } catch {
      if (!signal.aborted) setRevisionStatus('Không lưu được bản sửa. Hãy thử lại.');
    } finally {
      revisionRequest.current = false;
      if (!signal.aborted) setSavingRevision(false);
    }
  }

  return {
    ...content, base, draftStatus, savingDraft,
    changeDraft: (text:string) => updateContent({text,prompt:contentRef.current.prompt}),
    changePrompt: (prompt:string) => updateContent({text:contentRef.current.text,prompt}),
    saveDraft: () => base && !conflict && persistDraft(base),
    conflict, conflictStatus, refreshing, refreshConflict, resolveConflict,
    revisions, selectedRevision, setSelectedRevision, revisionStatus, savingRevision, saveRevision,
    recordings, loadStatus, reload: () => lifetime.current && load(lifetime.current.signal),
  };
}

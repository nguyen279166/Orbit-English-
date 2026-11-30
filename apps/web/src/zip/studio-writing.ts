import { useCallback, useEffect, useRef, useState } from 'react';
import { json, OutputError, outputRequest } from './studio-api.js';
import type { Draft, OutputState, Recording, Revision } from './studio-api.js';

const sessionKey = 'orbit:output:unsaved:v1';
type LocalDraft = { text: string; version: number | null };

function readUnsaved(): LocalDraft | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null');
    return typeof saved?.text === 'string' && (saved.version === null || Number.isInteger(saved.version))
      ? saved : null;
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
  const [text, setText] = useState(initial?.text ?? '');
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
  const textRef = useRef(initial?.text ?? '');
  const pendingLocal = useRef(initial);
  const draftRequest = useRef(false);
  const failedDraft = useRef<string | undefined>(undefined);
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
      if (!local || local.text === state.draft.text) {
        textRef.current = state.draft.text;
        setText(state.draft.text);
        pendingLocal.current = null;
        rememberDraft(null);
        setDraftStatus('Đã tải bản nháp.');
      } else if (local.version !== state.draft.version && (local.version !== null || state.draft.text)) {
        setConflict({draft: state.draft});
        setDraftStatus('Đã tạm dừng tự động lưu.');
      } else {
        pendingLocal.current = {text: local.text, version: state.draft.version};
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

  const syncLocal = useCallback((value: string, origin: Draft | undefined, blocked = false) => {
    pendingLocal.current = origin && !blocked && !draftRequest.current && origin.text === value
      ? null : {text: value, version: blocked ? pendingLocal.current?.version ?? null
        : origin?.version ?? pendingLocal.current?.version ?? null};
    rememberDraft(pendingLocal.current);
  }, []);

  function changeDraft(value: string) {
    failedDraft.current = undefined;
    textRef.current = value;
    setText(value);
    syncLocal(value, base, Boolean(conflict));
    if (!conflict) setDraftStatus(!base ? 'Đang giữ nội dung chưa đồng bộ.'
      : draftRequest.current ? 'Đang lưu; có thay đổi mới.'
        : base.text === value ? 'Đã lưu bản nháp.' : 'Đang chờ tự động lưu…');
  }

  const persistDraft = useCallback(async (origin: Draft) => {
    window.clearTimeout(autosave.current);
    const signal = lifetime.current?.signal;
    const value = textRef.current;
    if (!signal || signal.aborted || draftRequest.current || origin.text === value) return;
    draftRequest.current = true;
    setSavingDraft(true);
    setDraftStatus('Đang lưu bản nháp…');
    try {
      const {draft} = await outputRequest<{ draft: Draft }>(signal, '/draft', json('PUT', {text: value, version: origin.version}));
      if (signal.aborted) return;
      draftRequest.current = false;
      setBase(draft);
      syncLocal(textRef.current, draft);
      setDraftStatus(textRef.current === draft.text ? 'Đã lưu bản nháp.' : 'Đang chờ tự động lưu…');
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
    if (base && !conflict && !savingDraft && base.text !== text && text !== failedDraft.current) {
      autosave.current = window.setTimeout(() => void persistDraft(base), 700);
      return () => window.clearTimeout(autosave.current);
    }
  }, [base, conflict, savingDraft, text, persistDraft]);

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
      textRef.current = draft.text;
      setText(draft.text);
    }
    syncLocal(textRef.current, draft);
    if (textRef.current === draft.text) setDraftStatus('Đang dùng bản nháp trên máy chủ.');
    else void persistDraft(draft);
  }

  async function saveRevision() {
    const signal = lifetime.current?.signal;
    const value = textRef.current;
    if (!signal || !base || !value.trim() || revisionRequest.current) return;
    revisionRequest.current = true;
    setSavingRevision(true);
    setRevisionStatus('Đang lưu bản sửa…');
    try {
      const id = revisionAttempts.current.get(value) ?? crypto.randomUUID();
      revisionAttempts.current.set(value, id);
      const {revision} = await outputRequest<{ revision: Revision }>(signal, '/revisions', json('POST', {id, text: value}));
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
    text, base, draftStatus, savingDraft, changeDraft, saveDraft: () => base && !conflict && persistDraft(base),
    conflict, conflictStatus, refreshing, refreshConflict, resolveConflict,
    revisions, selectedRevision, setSelectedRevision, revisionStatus, savingRevision, saveRevision,
    recordings, loadStatus, reload: () => lifetime.current && load(lifetime.current.signal),
  };
}

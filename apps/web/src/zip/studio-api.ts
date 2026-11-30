export type Draft = { text: string; version: number };
export type Revision = { id: string; text: string; createdAt: string };
export type Recording = { id: string; label: string; createdAt: string };

export type OutputState = { draft: Draft; revisions: Revision[]; recordings: Recording[] };

const api = '/api/v1/output';
export const recordingPath = (id: string) => `/recordings/${encodeURIComponent(id)}`;
export const recordingUrl = (id: string) => api + recordingPath(id);

export class OutputError extends Error {
  constructor(readonly status: number, readonly draft?: Draft) {
    super(`Output API: ${status}`);
  }
}

export async function outputRequest<T>(signal: AbortSignal, path = '', options?: RequestInit): Promise<T> {
  const response = await fetch(api + path, {
    ...options, cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  if (!response.ok) {
    const draft = path === '/draft' && response.status === 409
      ? (await response.json().catch(() => null))?.draft : undefined;
    throw new OutputError(response.status, isDraft(draft) ? draft : undefined);
  }
  return response.status === 204 ? undefined as T : response.json();
}

export function isDraft(value: unknown): value is Draft {
  if (!value || typeof value !== 'object') return false;
  const {text, version} = value as Partial<Draft>;
  return typeof text === 'string' && typeof version === 'number' && Number.isInteger(version) && version >= 0;
}

export const json = (method: string, body: unknown): RequestInit => ({
  method, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body),
});

const dates = new Intl.DateTimeFormat('vi-VN', {dateStyle: 'short', timeStyle: 'short'});
export const timeLabel = (value: string) => {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dates.format(date) : 'Không rõ thời điểm';
};

export const countWords = (text: string) => text.trim() ? text.trim().split(/\s+/u).length : 0;

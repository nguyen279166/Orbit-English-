export const maxTranscriptBytes = 256 * 1024;
export const rowsPerPage = 150;

const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);

export function parseYouTubeLink(input: string): string | null {
  const value = input.trim();
  if (!/^https:\/\//i.test(value) || /[\s\\]/.test(value)) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  let id: string | null | undefined;
  if (url.hostname === 'youtu.be') {
    id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  } else if (youtubeHosts.has(url.hostname)) {
    if (url.pathname === '/watch' && url.searchParams.getAll('v').length === 1) id = url.searchParams.get('v');
    else id = /^\/(?:shorts|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export function embedUrl(videoId: string, start?: number) {
  const url = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
  url.searchParams.set('cc_lang_pref', 'en');
  url.searchParams.set('cc_load_policy', '1');
  if (start !== undefined) url.searchParams.set('start', String(Math.floor(start)));
  return url.href;
}

export type Cue = { start: number | null; end: number | null; text: string };
export type SubtitleFormat = 'auto' | 'srt' | 'vtt';

const timestampSource = String.raw`(?:\d{1,6}:)?[0-5]?\d:[0-5]\d(?:[.,]\d{1,3})?`;
const timingLine = new RegExp(`^(${timestampSource})\\s+-->\\s+(${timestampSource})(?:\\s.*)?$`);
const inlineTime = new RegExp(`^\\[?(${timestampSource})\\]?(?:\\s+|$)(.*)$`);

function toSeconds(stamp: string) {
  return stamp.replace(',', '.').split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
}

function cueText(text: string) {
  const entities: Record<string, string> = {
    '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&lrm;': '\u200e', '&rlm;': '\u200f',
  };
  return text.replace(/<\/?(?:b|i|u|c|v|lang|ruby|rt)(?=[\s.>])[^>]*>/gi, '')
    .replace(/<\d[\d:.,]*>/g, '')
    .replace(/&(?:amp|lt|gt|nbsp|lrm|rlm);/g, tag => entities[tag])
    .replace(/\s+/g, ' ').trim();
}

// A null start means the pasted line didn't include a timestamp.
export function parseTranscript(input: string, format: SubtitleFormat = 'auto'): Cue[] {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!text) return [];
  const lines = text.split('\n');
  const vtt = format === 'vtt' || /^WEBVTT(?:\s|$)/.test(text);
  const rows: Cue[] = [];
  if (format === 'srt' || vtt || lines.some(line => timingLine.test(line.trim()))) {
    for (const block of text.split(/\n(?:[^\S\n]*\n)+/)) {
      const parts = block.split('\n');
      if (vtt && /^(?:WEBVTT(?:\s|$)|NOTE(?:\s|$)|STYLE\s*$|REGION\s*$)/.test(parts[0].trim())) continue;
      const timingIndex = timingLine.test(parts[0].trim()) ? 0 : 1;
      const timing = timingLine.exec(parts[timingIndex]?.trim() ?? '');
      if (!timing) continue;
      const start = toSeconds(timing[1]);
      const end = toSeconds(timing[2]);
      if (end <= start) continue;
      const content = cueText(parts.slice(timingIndex + 1).join(' '));
      if (content) rows.push({ start, end, text: content });
    }
    return rows;
  }

  let pendingStart: number | null = null;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const time = inlineTime.exec(trimmed);
    if (time) pendingStart = toSeconds(time[1]);
    const content = time ? time[2].trim() : trimmed;
    if (content) {
      rows.push({ start: pendingStart, end: null, text: content });
      pendingStart = null;
    }
  }
  return rows;
}

export function findActiveCue(rows: Cue[], seconds: number) {
  let index = -1;
  let latest = -1;
  for (let i = 0; i < rows.length; i++) {
    const { start, end } = rows[i];
    if (start !== null && start >= latest && start <= seconds && (end === null || seconds < end)) {
      index = i;
      latest = start;
    }
  }
  return index;
}

export function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${hours ? `${pad(hours)}:` : ''}${pad(Math.floor(whole / 60) % 60)}:${pad(whole % 60)}`;
}

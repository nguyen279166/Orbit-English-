import type { CefrLevel, Lesson } from '../types/orbit.js';

export function formatTimecode(seconds: number) {
  const n = Math.floor(Math.max(0, seconds));
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

function normalizeSearch(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
}

export function filterLessons(lessons: Lesson[], search: string, level: CefrLevel | 'ALL') {
  const query = normalizeSearch(search);
  return lessons.filter(lesson => {
    if (level !== 'ALL' && lesson.level !== level) return false;
    if (!query) return true;
    return [lesson.title, lesson.topicVi, lesson.code, lesson.transcriptText ?? '',
      ...lesson.transcript.map(line => line.text), ...lesson.highlights.map(item => item.phrase)]
      .some(value => normalizeSearch(value).includes(query));
  });
}

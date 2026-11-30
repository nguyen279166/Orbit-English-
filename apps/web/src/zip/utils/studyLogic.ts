import type { CefrLevel, Lesson } from '../types/orbit';

export function formatTimecode(seconds: number) {
  const n = Math.floor(Math.max(0, seconds));
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

export function filterLessons(lessons: Lesson[], search: string, level: CefrLevel | 'ALL') {
  const query = search.trim().toLowerCase();
  return lessons.filter(lesson => (level === 'ALL' || lesson.level === level)
    && `${lesson.title} ${lesson.topicVi} ${lesson.code}`.toLowerCase().includes(query));
}

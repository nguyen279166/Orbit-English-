import { studySchema, type LessonQuiz } from '@orbit/contracts';
import type { Lesson, StudyLogEntry } from './types/orbit';

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`/api/v1/${path}`, {signal: AbortSignal.timeout(8000), ...init});
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
  return r.json();
}

export function json(body: unknown): RequestInit {
  return {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)};
}

type DbLesson = {slug:string; title:string; topic:string; level:'B1'|'B2'; transcript:string; question:string; answer:string;
  personal?:{excerpt:string;sourceUrl:string;questions:LessonQuiz[]} | null};
export async function lessonsFromDb(): Promise<Lesson[]> {
  const {lessons} = await request<{lessons:DbLesson[]}>('lessons');
  return lessons.map((row, i) => {
    let offset = 0;
    const transcript = (row.transcript.match(/[^.!?]+[.!?]*/g) ?? [row.transcript]).map((text, j) => {
      const startSec = offset;
      offset += Math.max(1, Math.ceil(text.trim().split(/\s+/).length / 2.4));
      return {id:`${row.slug}-${j}`, startSec, endSec:offset, text:text.trim(), speaker:''};
    });
    return {id:row.slug, code:`IN-${String(i+1).padStart(2,'0')}`, title:row.title, level:row.level, topicVi:row.topic,
      summaryVi:'Nghe, đọc bản chép và lưu cụm từ theo ngữ cảnh.', durationSec:offset, transcript, transcriptText:row.transcript, highlights:[],
      question:{prompt:row.question, options:[], correctIndex:-1, explanationVi:row.answer}, personal:row.personal ?? undefined};
  });
}

const skillInfo = {listen:['listening','Nghe · Đọc'], speak:['speaking','Luyện nói'], write:['writing','Luyện viết']} as const;
export async function studyFromDb() { return studySchema.parse(await request('study')); }
export function studyLog(study: Awaited<ReturnType<typeof studyFromDb>>): StudyLogEntry[] {
  return Object.entries(study.entries).sort(([a],[b]) => b.localeCompare(a)).flatMap(([day, tracks]) =>
    (Object.keys(skillInfo) as (keyof typeof skillInfo)[]).filter(track => tracks[track]).map(track => ({
      id:`${day}-${track}`, timeLabel:new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(`${day}T12:00:00+07:00`)),
      skill:skillInfo[track][0], titleVi:skillInfo[track][1], detailVi:'Đã ghi vào nhật ký',
    })));
}

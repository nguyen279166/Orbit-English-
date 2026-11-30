import {useState} from 'react';
import {clearMistake,usePracticeMemory} from '../practice-memory';
import {LessonQuiz} from './LessonQuiz';
import {ActiveListening,listeningLessons} from './ActiveListening';
import type {Lesson} from '../types/orbit';

export function MistakeReview({lessons}:{lessons:Lesson[]}) {
  const {mistakes} = usePracticeMemory();
  const [selected,setSelected] = useState('');
  const [correct,setCorrect] = useState('');
  const [retry,setRetry] = useState(0);
  const item = mistakes.find(entry => entry.id === selected);
  const listening = listeningLessons.find(lesson => `listening:${lesson.id}` === item?.id);
  const reading = item?.skill === 'Đọc' ? lessons.find(lesson => item.id.startsWith(`reading:${lesson.id}:`)) : undefined;
  return <section className="oe-panel rounded p-4 space-y-3 mt-4">
    <h2 className="font-semibold">Ôn lại lỗi nghe và đọc ({mistakes.length})</h2>
    <p className="text-sm">Làm lại câu đã sai, chưa xem đáp án. Danh sách nằm trên trình duyệt này.</p>
    {!mistakes.length ? <p className="text-sm">Chưa có câu cần ôn.</p> : <label className="block text-sm">Chọn câu để làm lại
      <select value={item?.id ?? ''} onChange={e => {setSelected(e.target.value); setCorrect('');}}
        className="block max-w-full rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-raised)] p-2">
        <option value="">Chọn một câu</option>
        {mistakes.map(entry => <option key={entry.id} value={entry.id}>{entry.skill} · {entry.question.prompt}</option>)}
      </select>
    </label>}
    {item && <>{listening ? <><ActiveListening key={`${item.id}:${retry}`} lesson={listening} onAnswer={ok => setCorrect(ok ? item.id : '')} />
      <button type="button" className="oe-panel rounded px-3 py-2 text-sm" onClick={() => {setRetry(n => n+1); setCorrect('');}}>Nghe lại từ đầu</button></>
      : <>{reading && <details className="text-sm">
        <summary>Đọc lại: {reading.title}</summary>
        <p lang="en" className="whitespace-pre-wrap [overflow-wrap:anywhere]">{reading.transcriptText}</p>
      </details>}<LessonQuiz key={item.id} question={item.question} onCheck={ok => setCorrect(ok ? item.id : '')} /></>}
      <button type="button" className="oe-panel rounded px-3 py-2 text-sm disabled:opacity-50" disabled={correct !== item.id}
        onClick={() => {clearMistake(item.id); setSelected(''); setCorrect('');}}>Đánh dấu đã ôn</button></>}
  </section>;
}

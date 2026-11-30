import {useRef,useState} from 'react';
import lessons from '../listening-lessons.json';
import {rememberMistake} from '../practice-memory';
import {LessonQuiz} from './LessonQuiz';
import {useReadingVoice,VoicePicker} from './VoicePicker';

export const listeningLessons = lessons;
const button = 'oe-panel rounded px-3 py-2 text-sm disabled:opacity-45';
export function ActiveListening({lesson,onContinue,onAnswer}:{lesson:typeof lessons[number];onContinue?:()=>void;onAnswer?:(ok:boolean)=>void}) {
  const reading = useReadingVoice();
  const [phase,setPhase] = useState<'listen'|'replay'|'reveal'>('listen');
  const [correct,setCorrect] = useState(false);
  const [heard,setHeard] = useState<number[]>([]);
  const [missing,setMissing] = useState(false);
  const [part,setPart] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const clip = `/lesson-audio/${lesson.id}-${part}.wav`;
  const markHeard = () => setHeard(items => items.includes(part) ? items : [...items,part]);
  function answer(ok:boolean) {
    if (!ok && !onAnswer) rememberMistake({id:`listening:${lesson.id}`,skill:'Nghe',question:lesson.question});
    setCorrect(ok); setPhase('replay'); audio.current?.pause(); reading.stop();
  }
  return <section className="oe-panel rounded p-4 space-y-3">
    <h2 className="font-semibold">Nghe chủ động · {lesson.level}</h2>
    {phase === 'listen' ? <p className="text-sm">Nghe cả hai đoạn, rồi chốt ý chính.</p> : <p className="text-sm">Nghe lại phần khó trước khi mở bản chép.</p>}
    <div className="flex flex-wrap gap-2">{lesson.parts.map((_,i) => <button type="button" key={i} className={button} aria-pressed={i === part}
      onClick={() => {if (i !== part) {audio.current?.pause(); reading.stop(); setMissing(false); setPart(i);}}}>Đoạn {i + 1}</button>)}</div>
    {!missing ? <audio key={clip} ref={audio} controls preload="metadata" aria-label={`Bài nghe đoạn ${part + 1} · Michael`} className="w-full max-w-md" src={clip}
      onEnded={markHeard} onError={() => setMissing(true)} /> : <div className="space-y-2">
      <p className="text-sm">Chưa có tệp chuẩn bị sẵn. Thử giọng cục bộ:</p>
      <VoicePicker voice={reading.voice} onChange={reading.choose} />
      <button type="button" className={button} disabled={reading.pending} onClick={() => {void reading.play(lesson.parts[part]);}}>Phát đoạn này</button>
      {reading.player}
      <p role="status" className="text-sm">{reading.status}</p>
      <button type="button" className={button} onClick={markHeard}>Mình đã nghe đoạn {part + 1}</button>
    </div>}
    {phase === 'listen' && <p className="text-sm">Đã nghe xong {heard.length}/{lesson.parts.length} đoạn.</p>}
    <LessonQuiz question={lesson.question} deferAnswer locked={heard.length < lesson.parts.length || phase !== 'listen'} onCheck={answer} />
    {phase === 'replay' && <button type="button" className={button} onClick={() => {setPhase('reveal'); onAnswer?.(correct);}}>Mở bản chép và đáp án</button>}
    {phase === 'reveal' && <div className="space-y-2 text-sm">
      <p role="status"><strong>{correct ? 'Đúng!' : 'Chưa đúng.'}</strong> {lesson.question.explanationVi}</p>
      <h3 lang="en" className="font-semibold">{lesson.title}</h3>
      {lesson.parts.map((text,i) => <p key={i} lang="en"><strong>{i + 1}. </strong>{text}</p>)}
      {onContinue && <button type="button" className={button} onClick={onContinue}>Xong phần nghe</button>}
    </div>}
  </section>;
}

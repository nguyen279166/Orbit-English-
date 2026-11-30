import {useId, useState} from 'react';
import type {ComprehensionQuestion} from '../types/orbit';

export function LessonQuiz({question,onCheck,locked=false,deferAnswer=false}:{question:ComprehensionQuestion & {evidence?:string};onCheck?:(correct:boolean)=>void;locked?:boolean;deferAnswer?:boolean}) {
  const name = useId();
  const [selected,setSelected] = useState<number>();
  const [checked,setChecked] = useState(false);
  return <fieldset className="space-y-2 border-b border-[var(--oe-border-grid)] pb-3 min-w-0 [overflow-wrap:anywhere]">
    <legend lang="en" className="text-sm font-medium mb-2">{question.prompt}</legend>
    {question.options.map((option,index) => <label key={index} lang="en" className="flex gap-2 rounded border border-[var(--oe-border-grid)] p-2 text-sm">
      <input type="radio" name={name} disabled={locked || (deferAnswer && checked)} checked={selected === index} onChange={() => {setSelected(index); setChecked(false);}} />{option}
    </label>)}
    <button type="button" className="oe-panel rounded px-3 py-2 text-sm disabled:opacity-50" disabled={locked || checked || (question.options.length > 0 && selected === undefined)}
      onClick={() => {setChecked(true); if (selected !== undefined) onCheck?.(selected === question.correctIndex);}}>{deferAnswer ? 'Chốt câu trả lời' : question.options.length ? 'Kiểm tra đáp án' : 'Xem đáp án'}</button>
    {checked && !deferAnswer && <div role="status" className="space-y-1 text-sm">
      {question.options.length > 0 && <p><strong>{selected === question.correctIndex ? 'Đúng!' : 'Chưa đúng.'} Đáp án: </strong><span lang="en">{question.options[question.correctIndex]}</span></p>}
      <p>{question.explanationVi}</p>
      {question.evidence && <p><strong>Dẫn chứng: </strong><q lang="en">{question.evidence}</q></p>}
    </div>}
  </fieldset>;
}

import {useId, useState} from 'react';
import type {ComprehensionQuestion} from '../types/orbit';

export function LessonQuiz({question}:{question:ComprehensionQuestion & {evidence?:string}}) {
  const name = useId();
  const [selected,setSelected] = useState<number>();
  const [checked,setChecked] = useState(false);
  return <fieldset className="space-y-2 border-b border-[var(--oe-border-grid)] pb-3 min-w-0 [overflow-wrap:anywhere]">
    <legend lang="en" className="text-sm font-medium mb-2">{question.prompt}</legend>
    {question.options.map((option,index) => <label key={index} lang="en" className="flex gap-2 rounded border border-[var(--oe-border-grid)] p-2 text-sm">
      <input type="radio" name={name} checked={selected === index} onChange={() => {setSelected(index); setChecked(false);}} />{option}
    </label>)}
    <button type="button" className="oe-panel rounded px-3 py-2 text-sm disabled:opacity-50" disabled={question.options.length > 0 && selected === undefined}
      onClick={() => setChecked(true)}>{question.options.length ? 'Kiểm tra đáp án' : 'Xem đáp án'}</button>
    {checked && <div role="status" className="space-y-1 text-sm">
      {question.options.length > 0 && <p><strong>{selected === question.correctIndex ? 'Đúng!' : 'Chưa đúng.'} Đáp án: </strong><span lang="en">{question.options[question.correctIndex]}</span></p>}
      <p>{question.explanationVi}</p>
      {question.evidence && <p><strong>Dẫn chứng: </strong><q lang="en">{question.evidence}</q></p>}
    </div>}
  </fieldset>;
}

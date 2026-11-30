import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {ActiveListening,listeningLessons} from './components/ActiveListening';

const Studio = lazy(() => import('./Studio'));
const Review = lazy(() => import('./Review'));
const key = 'orbit:guided-practice:v1';
type Plan = {lesson:string; mode:'speak'|'write'; step:0|1|2|3};
function restore():Plan|undefined {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (listeningLessons.some(lesson => lesson.id === value?.lesson) && (value.mode === 'speak' || value.mode === 'write') && [0,1,2,3].includes(value.step)) return value;
  } catch { /* A new session is always available. */ }
}
const button = 'oe-panel rounded px-3 py-2 text-sm';

export default function Practice({onChanged}:{onChanged:()=>void}) {
  const [plan,setPlan] = useState(restore);
  const [level,setLevel] = useState('B1');
  const [mode,setMode] = useState<Plan['mode']>('speak');
  const [lessonId,setLessonId] = useState(listeningLessons[0].id);
  const [storageFailed,setStorageFailed] = useState(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    stepHeading.current?.focus();
  }, [plan]);
  function update(next?:Plan) {
    focusNext.current = true;
    setPlan(next);
    try {if (next) localStorage.setItem(key,JSON.stringify(next)); else localStorage.removeItem(key); setStorageFailed(false);}
    catch {setStorageFailed(true);}
    window.scrollTo(0,0);
  }
  const lesson = listeningLessons.find(item => item.id === plan?.lesson) ?? listeningLessons[0];
  const advance = (step:Plan['step']) => {if (plan) update({...plan,step});};
  const stages = ['Nghe', (plan?.mode ?? mode) === 'speak' ? 'Nói' : 'Viết', 'Ôn thẻ'];
  return <div className="oe-practice space-y-5">
    <header className="oe-practice-header">
      <h1 className="oe-page-title" tabIndex={-1} ref={!plan ? stepHeading : undefined}>Luyện 15 phút</h1>
      <p className="oe-practice-note">Học theo nhịp của bạn. Thời lượng dưới đây chỉ là gợi ý.</p>
      <ol className="oe-practice-steps" aria-label="Tiến độ buổi học">
        {stages.map((label,index) => <li key={index} aria-current={plan?.step === index ? 'step' : undefined} data-done={plan && plan.step > index || undefined}>
          <span className="oe-step-number" aria-hidden="true">{plan && plan.step > index ? '✓' : index + 1}</span>
          <span><strong>{label}</strong><small>{[7,5,3][index]} phút</small></span>
        </li>)}
      </ol>
      {storageFailed && <p role="status">Không lưu được điểm dừng trên trình duyệt này.</p>}
      {!plan ? <div className="oe-practice-controls">
        <label>Mức bài nghe <select value={level} onChange={e => {
          setLevel(e.target.value);setLessonId(listeningLessons.find(item => item.level === e.target.value)?.id ?? listeningLessons[0].id);
        }}><option>B1</option><option>B2</option></select></label>
        <label>Phần luyện diễn đạt <select value={mode} onChange={e => setMode(e.target.value === 'write' ? 'write' : 'speak')}>
          <option value="speak">Nói lại</option><option value="write">Viết ngắn</option>
        </select></label>
        <button className="oe-primary" onClick={() => update({lesson:lessonId,mode,step:0})}>Bắt đầu buổi học</button>
      </div> : <div className="flex flex-wrap items-center gap-3 text-sm">
        <h2 tabIndex={-1} ref={stepHeading}>{['Bước 1/3 · Nghe','Bước 2/3 · Diễn đạt','Bước 3/3 · Ôn thẻ','Đã kết thúc buổi học'][plan.step]}</h2>
        <button className={button} onClick={() => {if (plan.step === 3 || window.confirm('Bắt đầu lại buổi học? Bản thu và bản nháp đã lưu không bị xóa.')) update();}}>Chọn buổi mới</button>
      </div>}
    </header>
    {plan?.step === 0 && <ActiveListening key={lesson.id} lesson={lesson} onContinue={() => advance(1)} />}
    <Suspense fallback={<p role="status">Đang mở bài luyện…</p>}>
      {plan?.step === 1 && <>
        {plan.mode === 'write' && <p className="oe-panel rounded p-4 text-sm">Viết 3–5 câu kể lại tình huống vừa nghe: chuyện gì xảy ra và bước tiếp theo là gì? Nếu đang viết bài khác, hãy lưu bản sửa trước khi đổi nội dung.</p>}
        <Studio mode={plan.mode} retellPrompt={lesson.retell} />
        <button className="oe-primary" onClick={() => {
          if (plan.mode === 'write' || window.confirm('Sang phần ôn thẻ? Bản thu chưa lưu sẽ không được giữ.')) advance(2);
        }}>Sang phần ôn thẻ</button>
      </>}
      {plan?.step === 2 && <>
        <Review onChanged={onChanged} />
        <button className="oe-primary" onClick={() => advance(3)}>Kết thúc buổi học</button>
      </>}
    </Suspense>
    {plan?.step === 3 && <p className="oe-panel rounded p-4">Bạn có thể quay lại Nhật ký học để ôn các câu nghe hoặc đọc đã sai. Việc kết thúc buổi không tự đánh dấu các kỹ năng đã hoàn thành.</p>}
  </div>;
}

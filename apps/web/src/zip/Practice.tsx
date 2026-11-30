import {lazy,Suspense,useState} from 'react';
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
  function update(next?:Plan) {
    setPlan(next);
    try {if (next) localStorage.setItem(key,JSON.stringify(next)); else localStorage.removeItem(key); setStorageFailed(false);}
    catch {setStorageFailed(true);}
    window.scrollTo(0,0);
  }
  const lesson = listeningLessons.find(item => item.id === plan?.lesson) ?? listeningLessons[0];
  const advance = (step:Plan['step']) => {if (plan) update({...plan,step});};
  return <div className="space-y-4">
    <header className="oe-panel rounded p-4 space-y-3">
      <h1 className="font-display text-xl font-bold">Luyện 15 phút</h1>
      <p className="text-sm">7 phút nghe · 5 phút {((plan?.mode ?? mode) === 'speak') ? 'nói' : 'viết'} · 3 phút ôn thẻ. Thời gian chỉ là gợi ý.</p>
      {storageFailed && <p role="status">Không lưu được điểm dừng trên trình duyệt này.</p>}
      {!plan ? <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">Mức bài nghe <select className="oe-panel rounded px-2 py-1" value={level} onChange={e => {
          setLevel(e.target.value);setLessonId(listeningLessons.find(item => item.level === e.target.value)?.id ?? listeningLessons[0].id);
        }}><option>B1</option><option>B2</option></select></label>
        <label className="text-sm">Phần luyện diễn đạt <select className="oe-panel rounded px-2 py-1" value={mode} onChange={e => setMode(e.target.value === 'write' ? 'write' : 'speak')}>
          <option value="speak">Nói lại</option><option value="write">Viết ngắn</option>
        </select></label>
        <button className={button} onClick={() => update({lesson:lessonId,mode,step:0})}>Bắt đầu buổi học</button>
      </div> : <div className="flex flex-wrap items-center gap-3 text-sm">
        <p>{['Bước 1/3 · Nghe','Bước 2/3 · Diễn đạt','Bước 3/3 · Ôn thẻ','Đã kết thúc buổi học'][plan.step]}</p>
        <button className={button} onClick={() => {if (plan.step === 3 || window.confirm('Bắt đầu lại buổi học? Bản thu và bản nháp đã lưu không bị xóa.')) update();}}>Chọn buổi mới</button>
      </div>}
    </header>
    {plan?.step === 0 && <ActiveListening key={lesson.id} lesson={lesson} onContinue={() => advance(1)} />}
    <Suspense fallback={<p role="status">Đang mở bài luyện…</p>}>
      {plan?.step === 1 && <>
        {plan.mode === 'write' && <p className="oe-panel rounded p-4 text-sm">Viết 3–5 câu kể lại tình huống vừa nghe: chuyện gì xảy ra và bước tiếp theo là gì? Nếu đang viết bài khác, hãy lưu bản sửa trước khi đổi nội dung.</p>}
        <Studio mode={plan.mode} retellPrompt={lesson.retell} />
        <button className={button} onClick={() => {
          if (plan.mode === 'write' || window.confirm('Sang phần ôn thẻ? Bản thu chưa lưu sẽ không được giữ.')) advance(2);
        }}>Sang phần ôn thẻ</button>
      </>}
      {plan?.step === 2 && <>
        <Review onChanged={onChanged} />
        <button className={button} onClick={() => advance(3)}>Kết thúc buổi học</button>
      </>}
    </Suspense>
    {plan?.step === 3 && <p className="oe-panel rounded p-4">Bạn có thể quay lại Nhật ký học để ôn các câu nghe hoặc đọc đã sai. Việc kết thúc buổi không tự đánh dấu các kỹ năng đã hoàn thành.</p>}
  </div>;
}

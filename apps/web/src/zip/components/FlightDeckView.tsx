import { ArrowRight, BookOpen, Headphones, Layers, Mic, Plus, Timer } from 'lucide-react';
import type { Lesson, ScreenId, StudyLogEntry } from '../types/orbit';
import { formatTimecode } from '../utils/studyLogic';
import { SessionDeck } from './SessionDeck';

interface FlightDeckViewProps {
  featuredLesson?: Lesson;
  lessonStatus: 'loading' | 'ready' | 'error';
  dueCount: number | null;
  recentLogs: StudyLogEntry[];
  completedToday: number | null;
  studyError: boolean;
  onOpenLesson: (lessonId: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export function FlightDeckView({featuredLesson,lessonStatus,dueCount,recentLogs,completedToday,studyError,onOpenLesson,onNavigate}:FlightDeckViewProps) {
  return <div className="oe-deck">
    <h1 className="oe-page-title">Hôm nay</h1>
    <div className="oe-deck-grid">
      <section className="oe-session" aria-labelledby="session-title">
        <div>
          <h2 id="session-title">Một buổi học.<br />Ba bước nhỏ.</h2>
          <p>Nghe trước khi nhìn chữ. Kể lại điều bạn hiểu, rồi ôn từ để nhớ lâu hơn.</p>
          <a href="#practice" className="oe-session-action">Luyện 15 phút <ArrowRight size={19} aria-hidden="true" /></a>
        </div>
        <ol className="oe-session-track" aria-label="Các bước luyện tập">
          <li><Headphones aria-hidden="true"/><span>Nghe chủ động</span><small>7 phút</small></li>
          <li><Mic aria-hidden="true"/><span>Nói hoặc viết</span><small>5 phút</small></li>
          <li><Layers aria-hidden="true"/><span>Ôn thẻ</span><small>3 phút</small></li>
        </ol>
      </section>
      <aside className="oe-deck-side" aria-label="Học theo cách của bạn">
        <h2>Học theo cách của bạn</h2>
        <button className="oe-deck-row" onClick={() => onNavigate('review')}><Layers aria-hidden="true"/><span><strong>Ôn thẻ</strong><small>{dueCount === null ? 'Mở hàng đợi' : !dueCount ? 'Không có thẻ đến hạn' : `${dueCount} thẻ đến hạn`}</small></span><ArrowRight aria-hidden="true"/></button>
        <button className="oe-deck-row" onClick={() => onNavigate('studio')}><Mic aria-hidden="true"/><span><strong>Studio</strong><small>Luyện nói & viết</small></span><ArrowRight aria-hidden="true"/></button>
        <button className="oe-deck-row" onClick={() => onNavigate('capture')}><Plus aria-hidden="true"/><span><strong>Nhặt từ</strong><small>Lưu từ hoặc cụm từ mới</small></span><ArrowRight aria-hidden="true"/></button>
      </aside>
    </div>
    <div className="oe-deck-grid oe-deck-lower">
      <section className="oe-deck-section" aria-label="Bài đọc gợi ý">
        <h2>Bài đọc gợi ý</h2>
        {featuredLesson ? <button className="oe-deck-row" onClick={() => onOpenLesson(featuredLesson.id)}>
          <BookOpen aria-hidden="true"/><span><strong lang="en">{featuredLesson.title}</strong><small>{featuredLesson.level} · {formatTimecode(featuredLesson.durationSec)}</small></span><ArrowRight aria-hidden="true"/>
        </button> : <p className="oe-deck-note">{lessonStatus === 'loading' ? 'Đang tải bài gợi ý…' : lessonStatus === 'error' ? 'Bạn vẫn có thể bắt đầu buổi nghe.' : 'Thư viện chưa có bài đọc.'}</p>}
      </section>
      <section className="oe-deck-section" aria-label="Nhật ký gần đây">
        <div className="oe-deck-heading"><h2>Nhật ký gần đây</h2><button className="oe-text-action" onClick={() => onNavigate('log')}>Xem nhật ký</button></div>
        {completedToday !== null && <p className="oe-deck-note">Đã ghi hôm nay: {completedToday}/3 kỹ năng</p>}
        {completedToday === null && <p className="oe-deck-note" role="status">{studyError ? 'Chưa tải được nhật ký.' : 'Đang tải nhật ký…'}</p>}
        {recentLogs.length > 0 && <ul className="oe-deck-log">{recentLogs.slice(0,3).map(entry => <li key={entry.id}>
          <div>{entry.titleVi}<small>{entry.detailVi}</small></div><span>{entry.timeLabel}</span>
        </li>)}</ul>}
      </section>
    </div>
    {featuredLesson && <details className="oe-deck-timer">
      <summary><Timer size={18} aria-hidden="true"/> Đồng hồ học tự do · 20 phút</summary>
      <SessionDeck dueCount={dueCount ?? 0} featuredLessonTitle={featuredLesson.title}
        onOpenFeaturedLesson={() => onOpenLesson(featuredLesson.id)} onOpenReview={() => onNavigate('review')} onOpenStudio={() => onNavigate('studio')} />
    </details>}
  </div>;
}

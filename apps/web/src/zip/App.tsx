import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { LandingView } from './components/LandingView';
import { FlightDeckView } from './components/FlightDeckView';
import { LibraryView } from './components/LibraryView';
import { CreateLesson } from './components/CreateLesson';
import { StudyLogView } from './components/StudyLogView';
import { MistakeReview } from './components/MistakeReview';
import { json, lessonsFromDb, request, studyFromDb, studyLog } from './api';
import { completionSchema } from '@orbit/contracts';
import type { Lesson, ScreenId, ThemeMode } from './types/orbit';

const Studio = lazy(() => import('./Studio'));
const Capture = lazy(() => import('./Capture'));
const Review = lazy(() => import('./Review'));
const Practice = lazy(() => import('./Practice'));
const hashes: Record<ScreenId,string> = {landing:'home','flight-deck':'deck',practice:'practice',library:'library',review:'review',studio:'studio',log:'log',capture:'capture'};
const isIntroAnchor = (hash:string) => ['#chu-trinh','#trai-nghiem','#thiet-ke'].includes(hash);
const dayView = () => location.hash === '#video' ? 'capture' :
  isIntroAnchor(location.hash) ? 'landing' :
  (Object.keys(hashes) as ScreenId[]).find(key => hashes[key] === location.hash.slice(1)) ??
  (new URLSearchParams(location.search).get('autostart') === '1' ? 'flight-deck' : 'landing');
function themePref(): ThemeMode {
  try { return localStorage.getItem('orbit-theme') === 'night' ? 'night' : 'alabaster'; } catch { return 'alabaster'; }
}

export default function App() {
  const [screen, setScreen] = useState(dayView);
  const [theme, setTheme] = useState(themePref);
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [lessonError, setLessonError] = useState(false);
  const [activeLesson, selectLesson] = useState('');
  const [libraryVersion, setLibraryVersion] = useState(0);
  const [study, setStudy] = useState<Awaited<ReturnType<typeof studyFromDb>> | null>(null);
  const [studyError, setStudyError] = useState(false);
  const [dueCount, setDueCount] = useState<number | null>(null);
  const [reviewed, setReviewed] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  const refresh = useCallback(() => {
    void studyFromDb().then(result => { setStudy(result); setStudyError(false); }).catch(() => { setStudy(null); setStudyError(true); });
    void request<{dueCount:number}>('cards/due').then(r => setDueCount(r.dueCount)).catch(() => setDueCount(null));
    void request<{reviewed:number}>('cards/activity').then(r => setReviewed(r.reviewed)).catch(() => setReviewed(null));
  }, []);
  const load = useCallback(() => {
    setLessonError(false);
    void lessonsFromDb().then(setLessons).catch(() => setLessonError(true));
    refresh();
  }, [refresh]);

  useEffect(load, [load]);
  useEffect(() => {
    const canonicalize = () => {
      if (location.hash === '#video') history.replaceState(history.state, '', '#capture');
    };
    const route = () => {
      canonicalize(); setScreen(dayView());
      if (!isIntroAnchor(location.hash)) window.scrollTo(0, 0);
    };
    canonicalize();
    window.addEventListener('hashchange', route);
    return () => window.removeEventListener('hashchange', route);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('orbit-theme', theme); } catch { /* optional preference */ }
  }, [theme]);

  const navigate = (view:ScreenId) => { location.hash = hashes[view]; };
  const openLesson = (id: string) => { selectLesson(id); navigate('library'); };
  const featured = lessons?.[0];
  const entries = study ? studyLog(study) : [];
  const legacy = (() => {
    try {
      const value = JSON.parse(localStorage.getItem('orbit-english-v1') ?? '{}');
      return Object.entries(value.entries ?? {}).flatMap(([studyDate, tracks]) => ['listen','speak','write'].flatMap(track => {
        if (!study || studyDate > study.today || !(tracks as Record<string,unknown> | null)?.[track]) return [];
        const result = completionSchema.safeParse({studyDate,track});
        return result.success && !study.entries[studyDate]?.[result.data.track] ? [result.data] : [];
      }));
    } catch { return []; }
  })();

  const readiness = lessonError ? <p role="status">Chưa tải được thư viện. <button onClick={load}>Thử lại ↻</button></p>
    : <p role="status">{lessons ? 'Thư viện chưa có bài học.' : 'Đang tải thư viện…'}</p>;
  return <div className="min-h-screen oe-grid-surface text-[var(--oe-ink-primary)] flex flex-col">
    <a className="oe-skip" href="#study-main" onClick={event => {event.preventDefault(); document.getElementById('study-main')?.focus();}}>Đến nội dung chính</a>
    <TopBar activeScreen={screen} onNavigate={navigate} dueCount={dueCount} />
    <main id="study-main" tabIndex={-1} className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      {screen === 'landing' && <LandingView dueCount={dueCount} lessonCount={lessons?.length ?? null} theme={theme} onChangeTheme={setTheme}
        onEnterFlightDeck={() => navigate('flight-deck')} onNavigate={navigate} onOpenFeaturedLesson={() => featured ? openLesson(featured.id) : navigate('library')} />}
      {screen === 'flight-deck' && <><FlightDeckView featuredLesson={featured} lessonStatus={lessonError ? 'error' : lessons ? 'ready' : 'loading'} dueCount={dueCount} recentLogs={entries}
        completedToday={study ? Object.keys(study.entries[study.today] ?? {}).length : null} studyError={studyError} onOpenLesson={openLesson} onNavigate={navigate} />
        {lessonError && readiness}
        {legacy.length > 0 && <button className="oe-panel mt-4 p-3" onClick={async event => {
          const button = event.currentTarget;
          button.disabled = true;
          try { for (const item of legacy) await request('study/completions',json(item)); setNotice('Đã nhập tiến độ cũ.'); }
          catch { setNotice('Chưa nhập hết tiến độ. Bạn có thể thử lại.'); }
          finally { button.disabled = false; refresh(); }
        }}>Nhập tiến độ cũ</button>}<p role="status">{notice}</p></>}
      {screen === 'library' && <div className="oe-library"><header className="oe-library-header"><div><h1 className="oe-page-title">Thư viện</h1><p>Chọn bài để nghe, đọc và lưu những cụm từ bạn muốn dùng lại.</p></div><a href="#practice" className="oe-library-action">Nghe chủ động · Luyện 15 phút</a></header><CreateLesson onSaved={async id => {
        setLessons(await lessonsFromDb()); setLessonError(false); selectLesson(id); setLibraryVersion(v => v + 1);
      }} />{lessons?.length ? <LibraryView key={libraryVersion} lessons={lessons} activeLessonId={activeLesson} onSelectLesson={selectLesson}
        onSavePhrase={async input => {
          await request('cards',json({lessonSlug:input.lessonId,term:input.phrase,meaning:input.meaningVi,sentence:input.sentence}));
          refresh();
        }} onComplete={async () => {
          const current = await studyFromDb();
          await request('study/completions',json({studyDate:current.today,track:'listen'})); refresh();
        }} onGoToReview={() => navigate('review')} /> : readiness}</div>}
      <Suspense fallback={<p role="status">Đang mở không gian học…</p>}>
        {screen === 'practice' && <Practice onChanged={refresh} />}
        {screen === 'review' && <Review onChanged={refresh} />}
        {screen === 'studio' && <Studio />}
        {screen === 'capture' && <Capture onStudyChanged={refresh} />}
      </Suspense>
      {screen === 'log' && <><StudyLogView entries={entries} reviewed={reviewed} connected={Boolean(study)} /><MistakeReview lessons={lessons ?? []} /></>}
    </main>
    <footer className="border-t border-[var(--oe-border-grid)] bg-[var(--oe-bg-surface)]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--oe-ink-muted)]">
        <button onClick={() => navigate('landing')} className="font-display font-semibold">Orbit English · Giới thiệu</button>
        <button className="px-2.5 py-1 rounded border border-[var(--oe-border-grid)] bg-[var(--oe-bg-raised)]" onClick={() => setTheme(theme === 'alabaster' ? 'night' : 'alabaster')}>
          Tông màu: {theme === 'alabaster' ? 'Nhôm ấm' : 'Than dịu'}
        </button>
      </div>
    </footer>
  </div>;
}

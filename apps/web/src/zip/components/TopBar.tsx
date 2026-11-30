import { BookOpen, Circle, House, Layers, List, Mic, Plus } from 'lucide-react';
import type { ScreenId } from '../types/orbit';

interface TopBarProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  dueCount: number | null;
}

const workspace = [
  { id: 'flight-deck', key: 'deck', label: 'Hôm nay', icon: House },
  { id: 'library', key: 'library', label: 'Thư viện', icon: BookOpen },
  { id: 'review', key: 'review', label: 'Ôn thẻ', icon: Layers },
  { id: 'studio', key: 'studio', label: 'Studio', icon: Mic },
  { id: 'log', key: 'log', label: 'Nhật ký', icon: List },
] as const;

export function TopBar({activeScreen,onNavigate,dueCount}:TopBarProps) {
  const landing = activeScreen === 'landing';
  return <header className="oe-topbar">
    <div className="oe-topbar-inner">
      <button type="button" className="oe-wordmark" onClick={() => onNavigate('landing')} aria-current={landing ? 'page' : undefined}>
        <Circle size={17} strokeWidth={3} aria-hidden="true"/> Orbit English
      </button>
      {landing ? <nav aria-label="Điều hướng giới thiệu" className="oe-intro-nav">
        <a href="#chu-trinh">Chu trình học</a><a href="#trai-nghiem">Xem thử</a><a href="#thiet-ke">Thiết kế</a>
      </nav> : <nav aria-label="Điều hướng học tập" className="oe-workspace-nav">
        {workspace.map(({id,key,label,icon:Icon}) => <button key={id} type="button" data-nav={key} onClick={() => onNavigate(id)}
          aria-current={activeScreen === id ? 'page' : activeScreen === 'practice' && id === 'flight-deck' ? 'location' : undefined}>
          <Icon size={17} aria-hidden="true"/><span>{label}</span>
          {id === 'review' && dueCount !== null && dueCount > 0 && <span className="oe-nav-count"><span className="sr-only">, số thẻ đến hạn: </span>{dueCount}</span>}
        </button>)}
      </nav>}
      {landing ? <button type="button" className="oe-primary" onClick={() => onNavigate('flight-deck')}>Mở trạm học</button> :
        <button type="button" data-nav="capture" className="oe-capture-nav" onClick={() => onNavigate('capture')} aria-current={activeScreen === 'capture' ? 'page' : undefined}>
          <Plus size={17} aria-hidden="true"/> Nhặt từ
        </button>}
    </div>
  </header>;
}

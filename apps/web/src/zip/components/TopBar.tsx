import { ScreenId } from '../types/orbit';

interface TopBarProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  dueCount: number | null;
}

const WORKSPACE_NAV: Array<{ id: ScreenId; label: string }> = [
  { id: 'flight-deck', label: 'Flight Deck' },
  { id: 'library', label: 'Thư viện' },
  { id: 'review', label: 'Ôn thẻ' },
  { id: 'studio', label: 'Studio' },
  { id: 'log', label: 'Nhật ký học' },
];

export function TopBar({ activeScreen, onNavigate, dueCount }: TopBarProps) {
  const isLanding = activeScreen === 'landing';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--oe-border-grid)] bg-[var(--oe-bg-surface)] shadow-[0_1px_0_var(--oe-border-grid)]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          aria-current={isLanding ? 'page' : undefined}
          className="font-display text-lg font-bold tracking-tight text-[var(--oe-ink-primary)] whitespace-nowrap shrink-0 hover:text-[var(--oe-accent-signal)] transition-colors text-left"
        >
          Orbit English
        </button>

        {isLanding ? (
          <nav
            aria-label="Điều hướng trang giới thiệu"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--oe-ink-secondary)]"
          >
            <a
              href="#chu-trinh"
              className="py-1 hover:text-[var(--oe-ink-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Chu trình học
            </a>
            <a
              href="#trai-nghiem"
              className="py-1 hover:text-[var(--oe-ink-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Xem thử trực tiếp
            </a>
            <a
              href="#thiet-ke"
              className="py-1 hover:text-[var(--oe-ink-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Triết lý thiết kế
            </a>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="py-1 hover:text-[var(--oe-ink-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Thư viện mẫu
            </button>
          </nav>
        ) : (
          <nav
            aria-label="Điều hướng trạm học"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {WORKSPACE_NAV.map((item) => {
              const isActive = activeScreen === item.id;
              const label =
                 item.id === 'review' && (dueCount ?? 0) > 0 ? `${item.label} (${dueCount})` : item.label;
              return (
                <button
                   key={item.id}
                   data-nav={item.id === 'flight-deck' ? 'deck' : item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'text-[var(--oe-ink-primary)] border-[var(--oe-accent-signal)]'
                      : 'text-[var(--oe-ink-muted)] border-transparent hover:text-[var(--oe-ink-primary)] hover:border-[var(--oe-border-strong)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        )}

        <div className="flex items-center shrink-0">
          {isLanding ? (
            <button
              type="button"
              onClick={() => onNavigate('flight-deck')}
              className="px-4 py-2 text-xs font-semibold rounded bg-[var(--oe-accent-signal)] hover:bg-[var(--oe-accent-signal-hover)] text-[var(--oe-accent-signal-ink)] whitespace-nowrap shrink-0 transition-colors"
            >
              Mở trạm học
            </button>
          ) : (
            <button
              type="button"
               onClick={() => onNavigate('previews')}
               data-nav="video"
              aria-current={activeScreen === 'previews' ? 'page' : undefined}
              className={`px-3.5 py-2 text-xs font-semibold rounded border whitespace-nowrap shrink-0 transition-colors ${
                activeScreen === 'previews'
                  ? 'bg-[var(--oe-accent-signal)] text-[var(--oe-accent-signal-ink)] border-[var(--oe-accent-signal)]'
                  : 'bg-[var(--oe-bg-raised)] text-[var(--oe-ink-primary)] border-[var(--oe-border-strong)] hover:border-[var(--oe-accent-cobalt)]'
              }`}
            >
               Video Lab
            </button>
          )}
        </div>
      </div>

      {/* Compact single-row mobile navigation */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden border-t border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)] px-1.5 flex items-center justify-between gap-0.5 overflow-x-auto"
      >
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          aria-current={isLanding ? 'page' : undefined}
          className={`px-2 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
            isLanding
              ? 'text-[var(--oe-ink-primary)] border-[var(--oe-accent-signal)]'
              : 'text-[var(--oe-ink-muted)] border-transparent'
          }`}
        >
          Giới thiệu
        </button>
        {WORKSPACE_NAV.map((item) => {
          const isActive = activeScreen === item.id;
          const label =
             item.id === 'review' && (dueCount ?? 0) > 0 ? `${item.label} (${dueCount})` : item.label;
          return (
            <button
               key={item.id}
               data-nav={item.id === 'flight-deck' ? 'deck' : item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`px-2 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'text-[var(--oe-ink-primary)] border-[var(--oe-accent-signal)]'
                  : 'text-[var(--oe-ink-muted)] border-transparent'
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

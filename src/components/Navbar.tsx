import { Calendar, Plus } from 'lucide-react';
import { AppView } from '../types/schedule';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  totalSessions: number;
  institutionCount: number;
}

export function Navbar({
  activeView,
  onNavigate,
  totalSessions,
  institutionCount,
}: NavbarProps) {
  const navItems: Array<{ id: AppView; label: string; count?: number }> = [
    { id: 'my-calendar', label: 'My Calendar' },
    { id: 'add-session', label: 'Add Session' },
    {
      id: 'manage-sessions',
      label: 'Manage Sessions',
      count: totalSessions > 0 ? totalSessions : undefined,
    },
    {
      id: 'institutions',
      label: 'Institutions',
      count: institutionCount > 0 ? institutionCount : undefined,
    },
  ];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#E6D9C8] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('my-calendar')}
          className="flex items-center gap-2.5 text-left font-display text-xl tracking-tight text-[#45363A] transition-colors hover:text-[#923D52] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#923D52] whitespace-nowrap shrink-0 sm:text-2xl"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E3C0BD] bg-[#F0D9D7]/70 text-[#923D52]"
          >
            <Calendar className="h-4 w-4" />
          </span>
          <span>My Teaching Calendar</span>
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#923D52] ${
                  isActive
                    ? 'font-bold text-[#923D52]'
                    : 'font-semibold text-[#897A76] hover:text-[#45363A]'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="ml-1.5 text-xs font-normal tabular-nums text-[#897A76]">
                    ({item.count})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[14px] h-[2px] bg-[#923D52]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="flex items-center shrink-0">
          {activeView === 'add-session' ? (
            <button
              type="button"
              onClick={() => onNavigate('my-calendar')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD0BE] bg-white px-3.5 py-2 text-xs font-bold text-[#45363A] transition-colors hover:border-[#923D52]/40 hover:bg-[#F0D9D7]/40 hover:text-[#923D52] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#923D52] whitespace-nowrap shrink-0 sm:text-sm"
            >
              <Calendar className="h-4 w-4 text-[#923D52]" aria-hidden="true" />
              <span>View Calendar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('add-session')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#923D52] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#7D3245] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#923D52] whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Session</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="grid md:hidden grid-cols-4 border-t border-[#E6D9C8] bg-white"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center justify-center gap-1 px-1 py-2.5 text-[11px] whitespace-nowrap border-b-2 transition-colors ${
                isActive
                  ? 'border-[#923D52] text-[#923D52] font-bold'
                  : 'border-transparent text-[#897A76] font-semibold'
              }`}
            >
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}

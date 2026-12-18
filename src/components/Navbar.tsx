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
    { id: 'my-calendar', label: 'Kalender Saya' },
    { id: 'add-session', label: 'Tambah Sesi' },
    {
      id: 'manage-sessions',
      label: 'Kelola Jadwal',
      count: totalSessions > 0 ? totalSessions : undefined,
    },
    {
      id: 'institutions',
      label: 'Lembaga',
      count: institutionCount > 0 ? institutionCount : undefined,
    },
  ];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#C8BBAA] bg-[#FFFDF8]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('my-calendar')}
          className="flex items-center gap-2.5 text-left text-lg font-bold tracking-tight text-[#292626] transition-colors hover:text-[#8F2945] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8F2945] whitespace-nowrap shrink-0 sm:text-xl"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C65D78] bg-[#F7E2E7] text-[#8F2945]"
          >
            <Calendar className="h-4 w-4" />
          </span>
          <span>My Teaching Calendar</span>
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8F2945] ${
                  isActive
                    ? 'font-bold text-[#8F2945]'
                    : 'font-semibold text-[#625C58] hover:text-[#292626]'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="ml-1.5 text-xs font-medium tabular-nums text-[#625C58]">
                    ({item.count})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[14px] h-[2.5px] bg-[#8F2945]"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8BBAA] bg-[#FFFDF8] px-3.5 py-2 text-xs font-semibold text-[#292626] transition-colors hover:border-[#8F2945] hover:bg-[#F7E2E7] hover:text-[#8F2945] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8F2945] whitespace-nowrap shrink-0 sm:text-sm"
            >
              <Calendar className="h-4 w-4 text-[#8F2945]" aria-hidden="true" />
              <span>Lihat Kalender</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('add-session')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8F2945] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#762038] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8F2945] whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Sesi</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation strip */}
      <nav
        aria-label="Navigasi seluler"
        className="grid md:hidden grid-cols-4 border-t border-[#C8BBAA] bg-[#FFFDF8]"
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
                  ? 'border-[#8F2945] text-[#8F2945] font-bold'
                  : 'border-transparent text-[#625C58] font-medium'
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

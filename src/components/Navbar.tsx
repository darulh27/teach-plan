import { CalendarDays, Plus } from 'lucide-react';
import { AppView } from '../types/schedule';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  totalSessions: number;
  draftCount: number;
}

export function Navbar({ activeView, onNavigate, totalSessions, draftCount }: NavbarProps) {
  const navItems: Array<{ id: AppView; label: string; count?: number }> = [
    { id: 'my-schedule', label: 'My Schedule' },
    { id: 'add-schedule', label: 'Add Schedule', count: draftCount > 0 ? draftCount : undefined },
    { id: 'manage-schedule', label: 'Manage Schedule', count: totalSessions > 0 ? totalSessions : undefined },
  ];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('my-schedule')}
          className="flex items-center gap-2.5 text-left font-display text-base font-bold tracking-tight text-slate-900 transition-colors hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 whitespace-nowrap shrink-0 sm:text-lg"
        >
          <CalendarDays className="h-5 w-5 text-blue-900 shrink-0" aria-hidden="true" />
          <span>My Teaching Schedule</span>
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
                className={`relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 ${
                  isActive ? 'text-blue-950 font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="ml-1.5 text-xs font-mono tabular-nums text-slate-400">
                    ({item.count})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-blue-900"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="flex items-center shrink-0">
          {activeView === 'add-schedule' ? (
            <button
              type="button"
              onClick={() => onNavigate('my-schedule')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0 sm:text-sm"
            >
              <CalendarDays className="h-4 w-4 text-blue-900" aria-hidden="true" />
              <span>Lihat Jadwal</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('add-schedule')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-950 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Jadwal</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation strip */}
      <nav
        aria-label="Navigasi mobile"
        className="flex md:hidden items-center justify-around border-t border-slate-100 bg-white px-2"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-1 items-center justify-center gap-1 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'border-blue-900 text-blue-950 font-semibold'
                  : 'border-transparent text-slate-600'
              }`}
            >
              <span>{item.label}</span>
              {item.count !== undefined && (
                <span className="font-mono tabular-nums text-[11px] text-slate-400">
                  ({item.count})
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

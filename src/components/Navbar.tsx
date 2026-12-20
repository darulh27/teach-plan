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
    <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md shadow-[0_4px_20px_-8px_rgba(35,48,68,0.10)]">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Friendly Rounded Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('my-calendar')}
          className="flex items-center gap-2.5 text-left font-display text-lg font-semibold tracking-tight text-[#233044] transition-colors hover:text-[#229EF2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#229EF2] whitespace-nowrap shrink-0 sm:text-xl"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#E8F6FF] text-[#229EF2] shadow-[inset_0_-2px_0_rgba(34,158,242,0.18)]"
          >
            <Calendar className="h-4 w-4 stroke-[2.5]" />
          </span>
          <span>Lentera Kelas App</span>
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#229EF2] ${
                  isActive
                    ? 'font-extrabold text-[#1C98EB]'
                    : 'font-bold text-[#64748B] hover:text-[#233044]'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span
                    className={`ml-1 text-xs font-bold tabular-nums ${
                      isActive ? 'text-[#1C98EB]' : 'text-[#94A3B8]'
                    }`}
                  >
                    ({item.count})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 -bottom-[12px] h-[3.5px] rounded-full bg-[#229EF2]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Pill Action */}
        <div className="flex items-center shrink-0">
          {activeView === 'add-session' ? (
            <button
              type="button"
              onClick={() => onNavigate('my-calendar')}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE8F5] bg-[#F4F8FC] px-4 py-2 text-xs font-extrabold text-[#233044] transition-colors hover:bg-[#E8F6FF] hover:text-[#1486D6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#229EF2] whitespace-nowrap shrink-0 sm:text-sm"
            >
              <Calendar className="h-4 w-4 text-[#229EF2]" aria-hidden="true" />
              <span>Lihat Kalender</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('add-session')}
              className="om-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-white transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#229EF2] whitespace-nowrap shrink-0 sm:px-5 sm:text-sm"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
              <span>Tambah Sesi</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation strip */}
      <nav
        aria-label="Navigasi seluler"
        className="grid md:hidden grid-cols-4 border-t border-[#E8F0F8] bg-white"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center justify-center gap-1 px-1 py-2.5 text-[11px] whitespace-nowrap border-b-[3px] transition-colors ${
                isActive
                  ? 'border-[#229EF2] text-[#1C98EB] font-extrabold'
                  : 'border-transparent text-[#64748B] font-bold'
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

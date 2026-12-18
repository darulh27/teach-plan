import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Printer,
  Repeat,
  X,
} from 'lucide-react';
import type { OccurrenceActionResult } from '../App';
import {
  CalendarSession,
  CalendarViewMode,
  DAYS_OF_WEEK,
  DAY_SHORT_ID,
  InstitutionProfile,
  MaterializedOccurrence,
} from '../types/schedule';
import {
  addDaysToDateString,
  buildMonthCalendarGrid,
  computeMonthlyStats,
  computeTimetableHourRange,
  expandSessionsInRange,
  formatDisplayDate,
  formatDurationLabel,
  formatMonthYearTitle,
  formatRupiah,
  getMonthBounds,
  getWeekStartMonday,
  parseDateParts,
  resolveInstitutionColors,
  timeToMinutes,
  toLocalDateString,
} from '../utils/scheduleLogic';
import { BotanicalEmptyIllustration, BotanicalSprig } from './BotanicalMotifs';
import { SessionDetailModal } from './SessionDetailModal';

interface CalendarDashboardViewProps {
  sessions: CalendarSession[];
  institutions: InstitutionProfile[];
  viewMode: CalendarViewMode;
  onChangeViewMode: (mode: CalendarViewMode) => void;
  anchorDate: string; // YYYY-MM-DD
  onChangeAnchorDate: (date: string) => void;
  onGoToAddSession: (prefillDate?: string) => void;
  onGoToManageSessions: () => void;
  onEditEntireSeries: (sessionId: string) => void;
  onUpdateOrMoveSingleOccurrence: (
    sessionId: string,
    fromDate: string,
    target: {
      date: string;
      startTime: string;
      endTime: string;
      studentName?: string;
      institutionName?: string;
      price?: number;
      notes?: string;
    },
  ) => OccurrenceActionResult;
  onCancelSingleOccurrence: (sessionId: string, date: string) => void;
  onDeleteSingleOccurrence: (sessionId: string, date: string) => void;
  onDeleteEntireSeries: (sessionId: string) => void;
}

export function CalendarDashboardView({
  sessions,
  institutions,
  viewMode,
  onChangeViewMode,
  anchorDate,
  onChangeAnchorDate,
  onGoToAddSession,
  onGoToManageSessions,
  onEditEntireSeries,
  onUpdateOrMoveSingleOccurrence,
  onCancelSingleOccurrence,
  onDeleteSingleOccurrence,
  onDeleteEntireSeries,
}: CalendarDashboardViewProps) {
  const todayDate = useMemo(() => toLocalDateString(), []);
  const anchorParts = useMemo(
    () => parseDateParts(anchorDate) ?? parseDateParts(todayDate)!,
    [anchorDate, todayDate],
  );

  const [selectedDayModalDate, setSelectedDayModalDate] = useState<string | null>(null);
  const [selectedOccurrence, setSelectedOccurrence] = useState<MaterializedOccurrence | null>(null);

  const currentYear = anchorParts.year;
  const currentMonth = anchorParts.month;

  const monthlyStats = useMemo(
    () => computeMonthlyStats(sessions, currentYear, currentMonth),
    [sessions, currentYear, currentMonth],
  );

  const monthGrid = useMemo(
    () => buildMonthCalendarGrid(currentYear, currentMonth),
    [currentYear, currentMonth],
  );

  const monthGridOccurrences = useMemo(() => {
    if (monthGrid.length === 0) return [];
    const rangeStart = monthGrid[0].date;
    const rangeEnd = monthGrid[monthGrid.length - 1].date;
    return expandSessionsInRange(sessions, rangeStart, rangeEnd, {
      includeInactiveOrCancelled: false,
    });
  }, [sessions, monthGrid]);

  const occurrencesByDate = useMemo(() => {
    const map = new Map<string, MaterializedOccurrence[]>();
    for (const occ of monthGridOccurrences) {
      const list = map.get(occ.date) ?? [];
      list.push(occ);
      map.set(occ.date, list);
    }
    return map;
  }, [monthGridOccurrences]);

  const weekMonday = useMemo(() => getWeekStartMonday(anchorDate), [anchorDate]);
  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysToDateString(weekMonday, i)),
    [weekMonday],
  );
  const weekOccurrences = useMemo(() => {
    const weekSunday = weekDates[6];
    return expandSessionsInRange(sessions, weekMonday, weekSunday, {
      includeInactiveOrCancelled: false,
    });
  }, [sessions, weekMonday, weekDates]);

  const weekHourRange = useMemo(
    () => computeTimetableHourRange(weekOccurrences),
    [weekOccurrences],
  );

  const agendaGroups = useMemo(() => {
    const { startDate, endDate } = getMonthBounds(currentYear, currentMonth);
    const list = expandSessionsInRange(sessions, startDate, endDate, {
      includeInactiveOrCancelled: false,
    });
    const grouped: Array<{ date: string; items: MaterializedOccurrence[] }> = [];
    for (const occ of list) {
      const last = grouped[grouped.length - 1];
      if (last && last.date === occ.date) {
        last.items.push(occ);
      } else {
        grouped.push({ date: occ.date, items: [occ] });
      }
    }
    return grouped;
  }, [sessions, currentYear, currentMonth]);

  const handleNavigatePrev = () => {
    if (viewMode === 'week') {
      onChangeAnchorDate(addDaysToDateString(anchorDate, -7));
      return;
    }
    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
    const nextStr = `${String(prevYear).padStart(4, '0')}-${String(prevMonth).padStart(2, '0')}-01`;
    onChangeAnchorDate(nextStr);
  };

  const handleNavigateNext = () => {
    if (viewMode === 'week') {
      onChangeAnchorDate(addDaysToDateString(anchorDate, 7));
      return;
    }
    const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
    const nextYear = currentMonth === 12 ? currentYear + 1 : currentYear;
    const nextStr = `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}-01`;
    onChangeAnchorDate(nextStr);
  };

  const handleToday = () => {
    onChangeAnchorDate(todayDate);
  };

  const selectedDayOccurrences = useMemo(() => {
    const target = selectedDayModalDate ?? anchorDate;
    return expandSessionsInRange(sessions, target, target, {
      includeInactiveOrCancelled: false,
    });
  }, [sessions, selectedDayModalDate, anchorDate]);

  const headerSubtitle = useMemo(() => {
    if (viewMode === 'week') {
      return `${formatDisplayDate(weekDates[0])} – ${formatDisplayDate(weekDates[6])}`;
    }
    return 'Perencana les privat bulanan & kelas rutin';
  }, [viewMode, weekDates]);

  if (sessions.length === 0) {
    return (
      <section
        aria-label="Selamat datang kalender kosong"
        className="mx-auto flex max-w-2xl flex-col items-center justify-center rounded-2xl border border-[#C8BBAA] bg-[#FFFDF8] px-6 py-14 text-center shadow-xs sm:py-20"
      >
        <BotanicalEmptyIllustration className="h-28 w-36" />
        <p className="mt-2 text-sm font-medium text-[#8F2945]">
          Perencana baru menanti jadwal pertama Anda
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#292626] sm:text-4xl text-balance">
          Belum Ada Jadwal Mengajar
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-[#625C58]">
          Jadwalkan kelas satu kali atau les privat rutin mingguan. Jadwal yang bentrok akan
          terdeteksi otomatis di setiap tanggal.
        </p>
        <button
          type="button"
          onClick={() => onGoToAddSession(todayDate)}
          className="mt-7 inline-flex items-center gap-2 rounded-lg bg-[#8F2945] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#762038] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8F2945]"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Sesi Pertama</span>
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6 print:space-y-0">
      {/* Top Calendar Header & Controls */}
      <section aria-label="Header dan kontrol kalender" className="no-print space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-[#8F2945] sm:text-base">
                {headerSubtitle}
              </span>
              <BotanicalSprig className="hidden h-5 w-12 sm:block" />
            </div>
            <h1
              data-testid="calendar-month-heading"
              className="text-3xl font-bold tracking-tight text-[#292626] sm:text-4xl leading-tight text-balance"
            >
              {formatMonthYearTitle(currentYear, currentMonth)}
            </h1>
            {monthlyStats.pausedCount > 0 && (
              <p className="text-xs font-medium text-[#625C58]">
                {monthlyStats.pausedCount} jadwal libur / dijeda disembunyikan ·{' '}
                <button
                  type="button"
                  onClick={onGoToManageSessions}
                  className="font-semibold text-[#8F2945] underline-offset-2 hover:underline"
                >
                  Kelola Jadwal
                </button>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Month Navigation Controls */}
            <div className="inline-flex items-center rounded-lg border border-[#C8BBAA] bg-[#FFFDF8] p-0.5 shadow-2xs">
              <button
                type="button"
                aria-label={viewMode === 'week' ? 'Minggu sebelumnya' : 'Bulan sebelumnya'}
                onClick={handleNavigatePrev}
                className="rounded-md p-2 text-[#292626] transition-colors hover:bg-[#F7E2E7] hover:text-[#8F2945]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="px-3 py-1.5 text-xs font-semibold text-[#292626] transition-colors hover:text-[#8F2945] whitespace-nowrap shrink-0"
              >
                Hari Ini
              </button>
              <button
                type="button"
                aria-label={viewMode === 'week' ? 'Minggu berikutnya' : 'Bulan berikutnya'}
                onClick={handleNavigateNext}
                className="rounded-md p-2 text-[#292626] transition-colors hover:bg-[#F7E2E7] hover:text-[#8F2945]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* View Switcher: Bulan / Minggu / Agenda */}
            <div
              role="group"
              aria-label="Mode tampilan kalender"
              className="inline-flex items-center gap-1 rounded-lg border border-[#C8BBAA] bg-[#FFFDF8] p-1"
            >
              {(
                [
                  { id: 'month', label: 'Bulan' },
                  { id: 'week', label: 'Minggu' },
                  { id: 'agenda', label: 'Agenda' },
                ] as const
              ).map((tab) => {
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeViewMode(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#8F2945] text-white shadow-xs'
                        : 'text-[#625C58] hover:text-[#292626]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8BBAA] bg-[#FFFDF8] px-3 py-2 text-xs font-semibold text-[#292626] transition-colors hover:border-[#8F2945] hover:text-[#8F2945] whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5 text-[#8F2945]" aria-hidden="true" />
              <span>Cetak / PDF</span>
            </button>

            <button
              type="button"
              onClick={() => onGoToAddSession(anchorDate)}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-[#8F2945] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#762038] whitespace-nowrap shrink-0 sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Sesi</span>
            </button>
          </div>
        </div>

        {/* Monthly Calendar Summary KPI Strip */}
        <div className="grid grid-cols-2 rounded-xl border border-[#C8BBAA] bg-[#FFFDF8] shadow-2xs lg:grid-cols-5 lg:divide-x lg:divide-[#C8BBAA]">
          <div className="border-b border-r border-[#C8BBAA] p-4 lg:border-b-0 lg:border-r-0 lg:px-5 lg:py-4">
            <p className="text-xs font-medium text-[#625C58]">Sesi Bulan Ini</p>
            <p
              data-testid="stat-month-sessions"
              className="mt-1 text-2xl font-bold tabular-nums text-[#8F2945]"
            >
              {monthlyStats.totalSessions}
            </p>
            <p className="mt-0.5 text-xs text-[#625C58] tabular-nums">
              {monthlyStats.recurringOccurrences} rutin · {monthlyStats.oneTimeSessions} sekali
            </p>
          </div>

          <div className="border-b border-[#C8BBAA] p-4 lg:border-b-0 lg:px-5 lg:py-4">
            <p className="text-xs font-medium text-[#625C58]">Jam Mengajar</p>
            <p
              data-testid="stat-month-hours"
              className="mt-1 text-2xl font-bold tabular-nums text-[#292626]"
            >
              {monthlyStats.totalHoursLabel}
            </p>
            <p className="mt-0.5 text-xs tabular-nums text-[#625C58]">
              {monthlyStats.totalMinutes} menit di {formatMonthYearTitle(currentYear, currentMonth)}
            </p>
          </div>

          <div className="border-b border-r border-[#C8BBAA] p-4 lg:border-b-0 lg:border-r-0 lg:px-5 lg:py-4">
            <p className="text-xs font-medium text-[#625C58]">Siswa Aktif</p>
            <p
              data-testid="stat-month-students"
              className="mt-1 text-2xl font-bold tabular-nums text-[#292626]"
            >
              {monthlyStats.activeStudents}
            </p>
            <p className="mt-0.5 text-xs text-[#625C58]">siswa bulan ini</p>
          </div>

          <div className="border-b border-[#C8BBAA] p-4 lg:border-b-0 lg:px-5 lg:py-4">
            <p className="text-xs font-medium text-[#625C58]">Lembaga Aktif</p>
            <p
              data-testid="stat-month-institutions"
              className="mt-1 text-2xl font-bold tabular-nums text-[#315C46]"
            >
              {monthlyStats.activeInstitutions}
            </p>
            <p className="mt-0.5 text-xs text-[#625C58]">mitra berwarna khusus</p>
          </div>

          <div className="col-span-2 p-4 lg:col-span-1 lg:px-5 lg:py-4">
            <p className="text-xs font-medium text-[#625C58]">Est. Pendapatan Bulanan</p>
            <p
              data-testid="stat-month-income"
              className="mt-1 text-xl font-bold tabular-nums text-[#8F2945] xl:text-2xl"
            >
              {formatRupiah(monthlyStats.monthlyIncome)}
            </p>
            <p className="mt-0.5 text-xs text-[#625C58]">dari sesi bulan ini</p>
          </div>
        </div>
      </section>

      {/* ==================== MONTH VIEW ==================== */}
      {viewMode === 'month' && (
        <section aria-label="Kalender mengajar bulanan" className="space-y-4">
          {/* Print header */}
          <div className="hidden print:flex items-baseline justify-between border-b border-[#C8BBAA] pb-2 mb-2">
            <div>
              <h2 className="text-2xl font-bold text-[#292626]">
                My Teaching Calendar — {formatMonthYearTitle(currentYear, currentMonth)}
              </h2>
            </div>
            <p className="text-xs text-[#625C58] tabular-nums">
              {monthlyStats.totalSessions} sesi · {monthlyStats.totalHoursLabel}
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#C8BBAA] bg-[#FFFDF8] shadow-xs print:rounded-lg print:shadow-none">
            {/* Weekday Header Row (Senin -> Minggu) */}
            <div className="grid grid-cols-7 border-b border-[#C8BBAA] bg-[#EFE9DF]">
              {DAYS_OF_WEEK.map((day, idx) => {
                const isWeekend = idx >= 5;
                return (
                  <div
                    key={day}
                    className={`border-r border-[#C8BBAA] px-2 py-2.5 text-center text-xs font-semibold tracking-wide last:border-r-0 sm:px-3 ${
                      isWeekend ? 'bg-[#F7E2E7]/65 text-[#8F2945]' : 'text-[#292626]'
                    }`}
                  >
                    {DAY_SHORT_ID[day]}
                  </div>
                );
              })}
            </div>

            {/* Monthly Grid Cells */}
            <div className="grid grid-cols-7">
              {monthGrid.map((cell, idx) => {
                const dayOccs = occurrencesByDate.get(cell.date) ?? [];
                const isToday = cell.date === todayDate;
                const isSelected = cell.date === anchorDate;
                const visibleOccs = dayOccs.slice(0, 3);
                const hiddenCount = dayOccs.length - visibleOccs.length;
                const isLastRow = idx >= monthGrid.length - 7;

                return (
                  <div
                    key={cell.date}
                    data-testid={`calendar-cell-${cell.date}`}
                    className={`group relative flex min-h-[76px] md:min-h-[132px] flex-col border-r border-[#C8BBAA] p-1.5 transition-colors last:border-r-0 sm:p-2 ${
                      !isLastRow ? 'border-b border-[#C8BBAA]' : ''
                    } ${
                      !cell.isCurrentMonth
                        ? 'bg-[#F4EFE6]/70 text-[#625C58]'
                        : cell.isWeekend
                          ? 'bg-[#FBF4F3]'
                          : 'bg-[#FFFDF8]'
                    } ${
                      isToday
                        ? 'bg-[#FAF0D2]/45 ring-1 ring-inset ring-[#E0AD42]'
                        : isSelected
                          ? 'ring-1 ring-inset ring-[#8F2945] bg-[#F7E2E7]/25'
                          : ''
                    }`}
                  >
                    {/* Date Number Header */}
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onChangeAnchorDate(cell.date);
                          if (window.innerWidth >= 768) {
                            setSelectedDayModalDate(cell.date);
                          }
                        }}
                        aria-label={`Buka jadwal harian untuk ${formatDisplayDate(cell.date)}`}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold tabular-nums transition-colors sm:text-sm ${
                          isToday
                            ? 'bg-[#E0AD42] text-[#292626] ring-1 ring-[#8F2945]/40'
                            : isSelected
                              ? 'bg-[#8F2945] text-white'
                              : cell.isCurrentMonth
                                ? 'text-[#292626] hover:bg-[#F7E2E7] hover:text-[#8F2945]'
                                : 'text-[#625C58] hover:bg-[#F7E2E7]/70'
                        }`}
                      >
                        {cell.dayNumber}
                      </button>

                      {dayOccs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onChangeAnchorDate(cell.date);
                            setSelectedDayModalDate(cell.date);
                          }}
                          className="hidden md:inline text-[11px] font-semibold tabular-nums text-[#625C58] opacity-0 transition-opacity group-hover:opacity-100 hover:text-[#8F2945]"
                        >
                          {dayOccs.length} sesi
                        </button>
                      )}
                    </div>

                    {/* Desktop Event Cards inside Cell */}
                    <div className="mt-1.5 hidden md:flex flex-col gap-1.5">
                      {visibleOccs.map((occ) => {
                        const colors = resolveInstitutionColors(occ.institutionName, institutions);
                        const isSpecial =
                          occ.occurrenceKind === 'extra' || occ.occurrenceKind === 'moved';
                        return (
                          <button
                            key={occ.occurrenceKey}
                            type="button"
                            onClick={() => setSelectedOccurrence(occ)}
                            style={{
                              backgroundColor: colors.bgHex,
                              color: colors.textHex,
                              borderColor: isSpecial ? '#E0AD42' : colors.borderHex,
                            }}
                            aria-label={`${occ.studentName}, ${occ.institutionName}, ${occ.startTime} sampai ${occ.endTime}`}
                            className={`flex w-full items-center justify-between gap-1 rounded-md border px-2 py-1 text-left transition-transform duration-150 hover:scale-[1.01] hover:shadow-xs focus-visible:outline-2 focus-visible:outline-[#8F2945] ${
                              isSpecial ? 'ring-1 ring-[#E0AD42]' : ''
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1 text-[11px] font-bold leading-tight">
                                <div className="flex items-center gap-1 min-w-0">
                                  {occ.occurrenceKind === 'extra' ? (
                                    <CalendarPlus
                                      className="h-3 w-3 shrink-0 text-[#9B6B08]"
                                      aria-hidden="true"
                                    />
                                  ) : occ.occurrenceKind === 'moved' ? (
                                    <ArrowRight
                                      className="h-3 w-3 shrink-0 text-[#9B6B08]"
                                      aria-hidden="true"
                                    />
                                  ) : occ.sessionType === 'recurring' ? (
                                    <Repeat
                                      className="h-2.5 w-2.5 shrink-0 text-[#315C46]"
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                  <span className="truncate">{occ.studentName}</span>
                                </div>
                                {isSpecial && (
                                  <span className="shrink-0 rounded bg-[#E0AD42] px-1 py-px text-[9px] font-bold text-[#292626]">
                                    {occ.occurrenceKind === 'extra' ? 'Ekstra' : 'Pindah'}
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[10px] font-semibold tabular-nums leading-tight">
                                {occ.startTime} · {occ.institutionName}
                              </div>
                            </div>
                          </button>
                        );
                      })}

                      {hiddenCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onChangeAnchorDate(cell.date);
                            setSelectedDayModalDate(cell.date);
                          }}
                          className="mt-0.5 rounded px-1.5 py-0.5 text-left text-[11px] font-bold text-[#8F2945] hover:bg-[#F7E2E7]"
                        >
                          +{hiddenCount} lainnya
                        </button>
                      )}
                    </div>

                    {/* Mobile Compact Event Dots */}
                    {dayOccs.length > 0 && (
                      <div className="mt-auto flex flex-wrap items-center gap-1 pt-1 md:hidden">
                        {dayOccs.slice(0, 4).map((occ) => {
                          const colors = resolveInstitutionColors(occ.institutionName, institutions);
                          const isSpecial =
                            occ.occurrenceKind === 'extra' || occ.occurrenceKind === 'moved';
                          return (
                            <span
                              key={occ.occurrenceKey}
                              style={{
                                backgroundColor: isSpecial ? '#E0AD42' : colors.swatchHex,
                              }}
                              className="h-2 w-2 rounded-full"
                              aria-hidden="true"
                            />
                          );
                        })}
                        {dayOccs.length > 4 && (
                          <span className="text-[10px] font-bold text-[#8F2945]">
                            +{dayOccs.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Selected Day Agenda Panel */}
          <div className="md:hidden rounded-2xl border border-[#C8BBAA] bg-[#FFFDF8] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#C8BBAA] pb-2.5">
              <div>
                <p className="text-xs font-medium text-[#625C58]">Tanggal Dipilih</p>
                <h2 className="text-lg font-bold text-[#292626]">
                  {formatDisplayDate(anchorDate)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onGoToAddSession(anchorDate)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#8F2945] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>

            {selectedDayOccurrences.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#625C58]">
                Belum ada jadwal mengajar pada tanggal ini.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDayOccurrences.map((occ) => {
                  const colors = resolveInstitutionColors(occ.institutionName, institutions);
                  const isSpecial =
                    occ.occurrenceKind === 'extra' || occ.occurrenceKind === 'moved';
                  return (
                    <button
                      key={occ.occurrenceKey}
                      type="button"
                      onClick={() => setSelectedOccurrence(occ)}
                      style={{
                        backgroundColor: colors.bgHex,
                        color: colors.textHex,
                        borderColor: isSpecial ? '#E0AD42' : colors.borderHex,
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-bold">{occ.studentName}</p>
                          {isSpecial && (
                            <span className="rounded bg-[#E0AD42] px-1.5 py-0.5 text-[10px] font-bold text-[#292626]">
                              {occ.occurrenceKind === 'extra' ? 'Tambahan' : 'Dipindah'}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs font-medium">
                          {occ.institutionName} · {occ.sessionType === 'recurring' ? 'Rutin' : 'Sekali'}
                        </p>
                      </div>
                      <span className="text-xs font-bold tabular-nums shrink-0">
                        {occ.startTime}–{occ.endTime}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Institution & Indicator Legend Footer */}
          {institutions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C8BBAA] bg-[#FFFDF8] px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                <span className="font-semibold text-[#625C58]">Lembaga:</span>
                {institutions.map((inst) => {
                  const colors = resolveInstitutionColors(inst.name, institutions);
                  return (
                    <span key={inst.key} className="inline-flex items-center gap-1.5 text-[#292626]">
                      <span
                        style={{ backgroundColor: colors.swatchHex }}
                        className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-semibold">{inst.name}</span>
                    </span>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[#292626]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Repeat className="h-3.5 w-3.5 text-[#315C46]" aria-hidden="true" />
                  <span>Jadwal rutin</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-[2px] bg-[#E0AD42] border border-[#9B6B08]"
                  />
                  <span>Tanggal tambahan / pindahan</span>
                </span>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ==================== WEEK VIEW (16:9 TIMETABLE FOR SELECTED WEEK) ==================== */}
      {viewMode === 'week' && (
        <section aria-label="Jadwal mengajar mingguan" className="space-y-3 print:space-y-0">
          <div className="overflow-x-auto rounded-2xl border border-[#C8BBAA] bg-[#FFFDF8] shadow-xs print:overflow-visible print:rounded-lg print:shadow-none">
            <div
              data-testid="weekly-timetable-slide"
              className="flex min-w-[860px] flex-col bg-[#FFFDF8] aspect-[16/9] print:min-w-0 print:w-full"
            >
              {/* Slide Header Band */}
              <div className="flex items-center justify-between border-b border-[#C8BBAA] bg-[#8F2945] px-6 py-3.5 text-white shrink-0">
                <div className="flex items-baseline gap-3">
                  <h2 className="text-lg font-bold sm:text-xl">My Teaching Calendar</h2>
                  <span className="text-sm font-medium text-[#FAF0D2]">
                    {formatDisplayDate(weekDates[0])} – {formatDisplayDate(weekDates[6])}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-white tabular-nums">
                  <span>
                    <strong className="text-[#E0AD42]">{weekOccurrences.length}</strong> sesi minggu ini
                  </span>
                </div>
              </div>

              {/* Column Headers: Jam + Sen..Min */}
              <div className="grid grid-cols-[62px_repeat(7,minmax(0,1fr))] border-b border-[#C8BBAA] bg-[#EFE9DF] shrink-0">
                <div className="flex items-center justify-center border-r border-[#C8BBAA] py-2 text-xs font-semibold text-[#625C58]">
                  Jam
                </div>
                {weekDates.map((dateStr, idx) => {
                  const parts = parseDateParts(dateStr)!;
                  const dayLabel = DAY_SHORT_ID[DAYS_OF_WEEK[idx]];
                  const isToday = dateStr === todayDate;
                  return (
                    <div
                      key={dateStr}
                      className={`flex items-center justify-between border-r border-[#C8BBAA] px-2.5 py-2 last:border-r-0 ${
                        idx >= 5 ? 'bg-[#F7E2E7]/60' : ''
                      }`}
                    >
                      <span className="text-xs font-bold text-[#292626]">{dayLabel}</span>
                      <span
                        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums ${
                          isToday ? 'bg-[#E0AD42] text-[#292626]' : 'text-[#625C58]'
                        }`}
                      >
                        {parts.day}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Timetable Grid Body */}
              {(() => {
                const { startHour, endHour } = weekHourRange;
                const totalHoursSpan = Math.max(1, endHour - startHour);
                const totalRangeMinutes = totalHoursSpan * 60;
                const startRangeMinutes = startHour * 60;
                const hourTicks: number[] = [];
                for (let h = startHour; h <= endHour; h += 1) hourTicks.push(h);

                return (
                  <div className="relative flex-1 min-h-[420px] grid grid-cols-[62px_repeat(7,minmax(0,1fr))] overflow-hidden print:min-h-0">
                    {/* Left Hour Gutter */}
                    <div className="relative border-r border-[#C8BBAA] bg-[#EFE9DF]">
                      {hourTicks.map((hour, idx) => {
                        const topPercent = (idx / totalHoursSpan) * 100;
                        const isFirst = idx === 0;
                        const isLast = idx === hourTicks.length - 1;
                        return (
                          <div
                            key={hour}
                            style={{ top: `${topPercent}%` }}
                            className={`absolute inset-x-0 flex justify-center ${
                              isFirst
                                ? 'translate-y-0 pt-0.5'
                                : isLast
                                  ? '-translate-y-full pb-0.5'
                                  : '-translate-y-1/2'
                            }`}
                          >
                            <span className="bg-[#FFFDF8] px-1 text-[11px] font-semibold tabular-nums text-[#625C58]">
                              {String(hour).padStart(2, '0')}:00
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* 7 Day Columns */}
                    {weekDates.map((dateStr, colIdx) => {
                      const dayOccs = weekOccurrences.filter((o) => o.date === dateStr);
                      return (
                        <div
                          key={dateStr}
                          className={`relative border-r border-[#C8BBAA] last:border-r-0 ${
                            colIdx >= 5 ? 'bg-[#FBF4F3]' : ''
                          }`}
                        >
                          {hourTicks.slice(0, -1).map((hour, idx) => {
                            const topPercent = (idx / totalHoursSpan) * 100;
                            const halfPercent = ((idx + 0.5) / totalHoursSpan) * 100;
                            return (
                              <div key={hour}>
                                <div
                                  style={{ top: `${topPercent}%` }}
                                  className="pointer-events-none absolute inset-x-0 border-t border-[#C8BBAA]/75"
                                />
                                <div
                                  style={{ top: `${halfPercent}%` }}
                                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#C8BBAA]/55"
                                />
                              </div>
                            );
                          })}

                          {dayOccs.map((occ) => {
                            const startMins = timeToMinutes(occ.startTime);
                            const duration = Math.max(15, occ.durationMinutes);
                            const topPercent = Math.max(
                              0,
                              ((startMins - startRangeMinutes) / totalRangeMinutes) * 100,
                            );
                            const heightPercent = Math.min(
                              100 - topPercent,
                              (duration / totalRangeMinutes) * 100,
                            );
                            const colors = resolveInstitutionColors(occ.institutionName, institutions);
                            const isCompact = duration <= 70;
                            const isSpecial =
                              occ.occurrenceKind === 'extra' || occ.occurrenceKind === 'moved';

                            return (
                              <button
                                key={occ.occurrenceKey}
                                type="button"
                                onClick={() => setSelectedOccurrence(occ)}
                                style={{
                                  top: `calc(${topPercent}% + 1.5px)`,
                                  height: `calc(${heightPercent}% - 3px)`,
                                  backgroundColor: colors.bgHex,
                                  color: colors.textHex,
                                  borderColor: isSpecial ? '#E0AD42' : colors.borderHex,
                                }}
                                aria-label={`${occ.studentName}, ${occ.institutionName}, ${occ.startTime} sampai ${occ.endTime}`}
                                className={`absolute inset-x-1 flex flex-col justify-between overflow-hidden rounded-lg border px-2 text-left transition-transform duration-150 hover:z-10 hover:scale-[1.01] hover:shadow-xs ${
                                  isCompact ? 'py-0.5' : 'py-1.5'
                                } ${isSpecial ? 'ring-1 ring-[#E0AD42]' : ''}`}
                              >
                                <div className="min-w-0 w-full">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="truncate text-[11px] font-bold leading-tight">
                                      {occ.studentName}
                                    </span>
                                    {isSpecial ? (
                                      <span className="rounded bg-[#E0AD42] px-1 text-[9px] font-bold text-[#292626] shrink-0">
                                        {occ.occurrenceKind === 'extra' ? 'Ekstra' : 'Pindah'}
                                      </span>
                                    ) : occ.sessionType === 'recurring' ? (
                                      <Repeat
                                        className="h-2.5 w-2.5 shrink-0 text-[#315C46]"
                                        aria-hidden="true"
                                      />
                                    ) : null}
                                  </div>
                                  <div className="truncate text-[10px] font-semibold leading-tight">
                                    {isCompact
                                      ? `${occ.startTime}–${occ.endTime} · ${occ.institutionName}`
                                      : occ.institutionName}
                                  </div>
                                </div>

                                {!isCompact && (
                                  <div className="truncate text-[10px] font-semibold tabular-nums leading-none">
                                    {occ.startTime}–{occ.endTime}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </section>
      )}

      {/* ==================== AGENDA VIEW ==================== */}
      {viewMode === 'agenda' && (
        <section aria-label="Agenda mengajar kronologis" className="space-y-4">
          {agendaGroups.length === 0 ? (
            <div className="rounded-2xl border border-[#C8BBAA] bg-[#FFFDF8] px-6 py-14 text-center">
              <BotanicalEmptyIllustration className="mx-auto h-20 w-28" />
              <p className="mt-2 text-xl font-bold text-[#292626]">
                Tidak Ada Sesi di {formatMonthYearTitle(currentYear, currentMonth)}
              </p>
              <p className="mt-1 text-sm text-[#625C58]">
                Pindah ke bulan lain atau tambahkan sesi mengajar baru.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {agendaGroups.map((group) => {
                const isToday = group.date === todayDate;
                return (
                  <div
                    key={group.date}
                    className="overflow-hidden rounded-2xl border border-[#C8BBAA] bg-[#FFFDF8] shadow-2xs"
                  >
                    <div className="flex items-center justify-between border-b border-[#C8BBAA] bg-[#EFE9DF] px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <CalendarIcon className="h-4 w-4 text-[#8F2945]" aria-hidden="true" />
                        <h2 className="text-base font-semibold text-[#292626]">
                          {formatDisplayDate(group.date)}
                        </h2>
                        {isToday && (
                          <span className="rounded bg-[#E0AD42] px-1.5 py-0.5 text-xs font-bold text-[#292626]">
                            Hari Ini
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-[#625C58]">
                        {group.items.length} sesi
                      </span>
                    </div>

                    <div className="divide-y divide-[#C8BBAA]">
                      {group.items.map((occ) => {
                        const colors = resolveInstitutionColors(occ.institutionName, institutions);
                        return (
                          <button
                            key={occ.occurrenceKey}
                            type="button"
                            onClick={() => setSelectedOccurrence(occ)}
                            className="flex w-full flex-col gap-2 px-5 py-3.5 text-left transition-colors hover:bg-[#F4EFE6]/60 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-start gap-3.5 min-w-0">
                              <span
                                style={{
                                  backgroundColor: colors.bgHex,
                                  borderColor: colors.borderHex,
                                }}
                                className="mt-1 h-3.5 w-3.5 rounded-[3px] border shrink-0"
                                aria-hidden="true"
                              />
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-bold text-[#292626]">
                                    {occ.studentName}
                                  </span>
                                  <span className="text-xs font-semibold text-[#625C58]">
                                    · {occ.institutionName}
                                  </span>
                                  {occ.occurrenceKind === 'extra' ? (
                                    <span className="rounded bg-[#FAF0D2] border border-[#E0AD42] px-1.5 py-0.5 text-xs font-semibold text-[#6B4907]">
                                      Tanggal Tambahan
                                    </span>
                                  ) : occ.occurrenceKind === 'moved' ? (
                                    <span className="rounded bg-[#FAF0D2] border border-[#E0AD42] px-1.5 py-0.5 text-xs font-semibold text-[#6B4907]">
                                      Dipindah
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#315C46]">
                                      {occ.sessionType === 'recurring' ? (
                                        <>
                                          · <Repeat className="h-3 w-3" aria-hidden="true" /> Rutin
                                        </>
                                      ) : (
                                        <span className="text-[#8F2945]">· Sekali</span>
                                      )}
                                    </span>
                                  )}
                                </div>
                                {occ.notes && (
                                  <p className="truncate text-xs text-[#625C58]">{occ.notes}</p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-4 pl-7 sm:pl-0 shrink-0">
                              {occ.price !== undefined && (
                                <span className="text-xs font-bold tabular-nums text-[#8F2945]">
                                  {formatRupiah(occ.price)}
                                </span>
                              )}
                              <div className="flex items-center gap-1.5 text-xs font-bold tabular-nums text-[#292626]">
                                <Clock className="h-3.5 w-3.5 text-[#315C46]" aria-hidden="true" />
                                <span>
                                  {occ.startTime} – {occ.endTime}
                                </span>
                                <span className="font-normal text-[#625C58]">
                                  ({formatDurationLabel(occ.durationMinutes)})
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Daily Schedule Drawer / Modal */}
      {selectedDayModalDate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="daily-schedule-title"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#292626]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedDayModalDate(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#C8BBAA] bg-[#FFFDF8] p-6 shadow-xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#C8BBAA] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#8F2945]">Jadwal Harian</p>
                <h2 id="daily-schedule-title" className="text-2xl font-bold text-[#292626]">
                  {formatDisplayDate(selectedDayModalDate)}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup jadwal harian"
                onClick={() => setSelectedDayModalDate(null)}
                className="rounded-lg p-1.5 text-[#625C58] hover:bg-[#F7E2E7] hover:text-[#8F2945]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {selectedDayOccurrences.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm font-semibold text-[#292626]">
                    Belum ada jadwal pada tanggal ini
                  </p>
                  <p className="mt-1 text-xs text-[#625C58]">
                    Nikmati waktu luang Anda, atau jadwalkan sesi baru satu kali maupun rutin.
                  </p>
                </div>
              ) : (
                selectedDayOccurrences.map((occ) => {
                  const colors = resolveInstitutionColors(occ.institutionName, institutions);
                  const isSpecial =
                    occ.occurrenceKind === 'extra' || occ.occurrenceKind === 'moved';
                  return (
                    <button
                      key={occ.occurrenceKey}
                      type="button"
                      onClick={() => {
                        setSelectedDayModalDate(null);
                        setSelectedOccurrence(occ);
                      }}
                      style={{
                        backgroundColor: colors.bgHex,
                        color: colors.textHex,
                        borderColor: isSpecial ? '#E0AD42' : colors.borderHex,
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-transform hover:scale-[1.01]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          {occ.sessionType === 'recurring' && !isSpecial && (
                            <Repeat className="h-3.5 w-3.5 shrink-0 text-[#315C46]" aria-hidden="true" />
                          )}
                          <span className="truncate text-sm font-bold">{occ.studentName}</span>
                          {isSpecial && (
                            <span className="rounded bg-[#E0AD42] px-1.5 py-0.5 text-[10px] font-bold text-[#292626]">
                              {occ.occurrenceKind === 'extra' ? 'Tambahan' : 'Dipindah'}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs font-medium">
                          {occ.institutionName} · {occ.sessionType === 'recurring' ? 'Rutin' : 'Sekali'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold tabular-nums">
                          {occ.startTime} – {occ.endTime}
                        </p>
                        {occ.price !== undefined && (
                          <p className="text-[11px] font-semibold tabular-nums">
                            {formatRupiah(occ.price)}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#C8BBAA] pt-4">
              <button
                type="button"
                onClick={() => {
                  const d = selectedDayModalDate;
                  setSelectedDayModalDate(null);
                  onGoToAddSession(d);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#8F2945] px-4 py-2 text-xs font-semibold text-white hover:bg-[#762038]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Sesi di Tanggal Ini</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedDayModalDate(null)}
                className="rounded-lg border border-[#C8BBAA] bg-[#FFFDF8] px-4 py-2 text-xs font-semibold text-[#292626]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session Detail Modal */}
      {selectedOccurrence && (
        <SessionDetailModal
          occurrence={selectedOccurrence}
          institutions={institutions}
          onClose={() => setSelectedOccurrence(null)}
          onEditEntireSeries={onEditEntireSeries}
          onUpdateOrMoveSingleOccurrence={onUpdateOrMoveSingleOccurrence}
          onCancelSingleOccurrence={onCancelSingleOccurrence}
          onDeleteSingleOccurrence={onDeleteSingleOccurrence}
          onDeleteEntireSeries={onDeleteEntireSeries}
        />
      )}
    </div>
  );
}

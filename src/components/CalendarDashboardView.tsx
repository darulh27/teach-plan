import { useMemo, useState } from 'react';
import {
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
import {
  CalendarSession,
  CalendarViewMode,
  DAYS_OF_WEEK,
  DAY_SHORT_EN,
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
  onUpdateSingleOccurrence: (
    sessionId: string,
    date: string,
    patch: {
      startTime: string;
      endTime: string;
      durationMinutes: number;
      studentName: string;
      institutionName: string;
      price?: number;
      notes?: string;
    },
  ) => void;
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
  onUpdateSingleOccurrence,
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

  // Month occurrences (including overflow edge cells so the whole grid displays sessions!)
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

  // Week view occurrences (Mon..Sun around anchorDate)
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

  // Agenda occurrences (selected month from anchorDate/monthStart onward)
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
    return 'Monthly private tutoring & recurring class planner';
  }, [viewMode, weekDates]);

  if (sessions.length === 0) {
    return (
      <section
        aria-label="Empty calendar welcome"
        className="mx-auto flex max-w-2xl flex-col items-center justify-center rounded-2xl border border-[#E6D9C8] bg-white px-6 py-14 text-center shadow-xs sm:py-20"
      >
        <BotanicalEmptyIllustration className="h-28 w-36" />
        <p className="mt-2 font-accent text-base italic text-[#897A76]">
          A fresh planner awaiting your first lesson
        </p>
        <h1 className="mt-1 font-display text-3xl text-[#45363A] sm:text-4xl text-balance">
          No Teaching Sessions Yet
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-[#897A76]">
          Schedule one-time institution workshops or weekly recurring private lessons. Conflicts
          are detected automatically across every date.
        </p>
        <button
          type="button"
          onClick={() => onGoToAddSession(todayDate)}
          className="mt-7 inline-flex items-center gap-2 rounded-lg bg-[#923D52] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#7D3245] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#923D52]"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          <span>Add Your First Session</span>
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6 print:space-y-0">
      {/* Top Calendar Editorial Header & Controls */}
      <section aria-label="Calendar header and controls" className="no-print space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="font-accent text-base italic text-[#923D52] sm:text-lg">
                {headerSubtitle}
              </span>
              <BotanicalSprig className="hidden h-6 w-14 sm:block" />
            </div>
            <h1
              data-testid="calendar-month-heading"
              className="font-display text-3xl tracking-tight text-[#45363A] sm:text-[38px] leading-tight text-balance"
            >
              {formatMonthYearTitle(currentYear, currentMonth)}
            </h1>
            {monthlyStats.pausedCount > 0 && (
              <p className="text-xs text-[#897A76]">
                {monthlyStats.pausedCount} paused / holiday session(s) hidden ·{' '}
                <button
                  type="button"
                  onClick={onGoToManageSessions}
                  className="font-bold text-[#923D52] underline-offset-2 hover:underline"
                >
                  Manage Sessions
                </button>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Month Navigation Controls */}
            <div className="inline-flex items-center rounded-lg border border-[#DDD0BE] bg-white p-0.5 shadow-2xs">
              <button
                type="button"
                aria-label={viewMode === 'week' ? 'Previous week' : 'Previous month'}
                onClick={handleNavigatePrev}
                className="rounded-md p-2 text-[#45363A] transition-colors hover:bg-[#F0D9D7]/60 hover:text-[#923D52]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="px-3 py-1.5 text-xs font-bold text-[#45363A] transition-colors hover:text-[#923D52] whitespace-nowrap shrink-0"
              >
                Today
              </button>
              <button
                type="button"
                aria-label={viewMode === 'week' ? 'Next week' : 'Next month'}
                onClick={handleNavigateNext}
                className="rounded-md p-2 text-[#45363A] transition-colors hover:bg-[#F0D9D7]/60 hover:text-[#923D52]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* View Switcher: Month / Week / Agenda */}
            <div
              role="group"
              aria-label="Calendar view mode"
              className="inline-flex items-center gap-1 rounded-lg border border-[#DDD0BE] bg-[#FAF8F6] p-1"
            >
              {(
                [
                  { id: 'month', label: 'Month' },
                  { id: 'week', label: 'Week' },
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
                    className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#923D52] text-white shadow-xs'
                        : 'text-[#897A76] hover:text-[#45363A]'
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-xs font-bold text-[#45363A] transition-colors hover:border-[#923D52]/40 hover:text-[#923D52] whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5 text-[#923D52]" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={() => onGoToAddSession(anchorDate)}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-[#923D52] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#7D3245] whitespace-nowrap shrink-0 sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Session</span>
            </button>
          </div>
        </div>

        {/* Monthly Calendar Summary KPI Strip */}
        <div className="grid grid-cols-2 rounded-xl border border-[#E6D9C8] bg-white shadow-2xs lg:grid-cols-5 lg:divide-x lg:divide-[#E6D9C8]">
          <div className="border-b border-r border-[#E6D9C8] p-4 lg:border-b-0 lg:border-r-0 lg:px-5 lg:py-4">
            <p className="text-xs font-semibold text-[#897A76]">Sessions This Month</p>
            <p
              data-testid="stat-month-sessions"
              className="mt-1 font-display text-2xl tabular-nums text-[#923D52]"
            >
              {monthlyStats.totalSessions}
            </p>
            <p className="mt-0.5 text-xs text-[#897A76] tabular-nums">
              {monthlyStats.recurringOccurrences} recurring · {monthlyStats.oneTimeSessions} one-time
            </p>
          </div>

          <div className="border-b border-[#E6D9C8] p-4 lg:border-b-0 lg:px-5 lg:py-4">
            <p className="text-xs font-semibold text-[#897A76]">Teaching Hours</p>
            <p
              data-testid="stat-month-hours"
              className="mt-1 font-display text-2xl tabular-nums text-[#45363A]"
            >
              {monthlyStats.totalHoursLabel}
            </p>
            <p className="mt-0.5 text-xs tabular-nums text-[#897A76]">
              {monthlyStats.totalMinutes} mins in {formatMonthYearTitle(currentYear, currentMonth)}
            </p>
          </div>

          <div className="border-b border-r border-[#E6D9C8] p-4 lg:border-b-0 lg:border-r-0 lg:px-5 lg:py-4">
            <p className="text-xs font-semibold text-[#897A76]">Active Students</p>
            <p
              data-testid="stat-month-students"
              className="mt-1 font-display text-2xl tabular-nums text-[#45363A]"
            >
              {monthlyStats.activeStudents}
            </p>
            <p className="mt-0.5 text-xs text-[#897A76]">students this month</p>
          </div>

          <div className="border-b border-[#E6D9C8] p-4 lg:border-b-0 lg:px-5 lg:py-4">
            <p className="text-xs font-semibold text-[#897A76]">Active Institutions</p>
            <p
              data-testid="stat-month-institutions"
              className="mt-1 font-display text-2xl tabular-nums text-[#405C48]"
            >
              {monthlyStats.activeInstitutions}
            </p>
            <p className="mt-0.5 text-xs text-[#897A76]">color-coded partners</p>
          </div>

          <div className="col-span-2 p-4 lg:col-span-1 lg:px-5 lg:py-4">
            <p className="text-xs font-semibold text-[#897A76]">Est. Monthly Income</p>
            <p
              data-testid="stat-month-income"
              className="mt-1 font-display text-xl tabular-nums text-[#923D52] xl:text-2xl"
            >
              {formatRupiah(monthlyStats.monthlyIncome)}
            </p>
            <p className="mt-0.5 text-xs text-[#897A76]">from sessions this month</p>
          </div>
        </div>
      </section>

      {/* ==================== MONTH VIEW ==================== */}
      {viewMode === 'month' && (
        <section aria-label="Monthly teaching calendar" className="space-y-4">
          {/* Print header (visible only in print mode) */}
          <div className="hidden print:flex items-baseline justify-between border-b border-[#E6D9C8] pb-2 mb-2">
            <div>
              <h2 className="font-display text-2xl text-[#45363A]">
                My Teaching Calendar — {formatMonthYearTitle(currentYear, currentMonth)}
              </h2>
            </div>
            <p className="text-xs text-[#897A76] tabular-nums">
              {monthlyStats.totalSessions} sessions · {monthlyStats.totalHoursLabel}
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E6D9C8] bg-white shadow-xs print:rounded-lg print:shadow-none">
            {/* Weekday Header Row (Monday -> Sunday) */}
            <div className="grid grid-cols-7 border-b border-[#E6D9C8] bg-[#FAF8F6]">
              {DAYS_OF_WEEK.map((day, idx) => {
                const isWeekend = idx >= 5;
                return (
                  <div
                    key={day}
                    className={`border-r border-[#E6D9C8] px-2 py-2.5 text-center text-xs font-bold tracking-wide last:border-r-0 sm:px-3 ${
                      isWeekend ? 'bg-[#F0D9D7]/30 text-[#923D52]' : 'text-[#45363A]'
                    }`}
                  >
                    {DAY_SHORT_EN[day]}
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
                    className={`group relative flex min-h-[76px] md:min-h-[128px] flex-col border-r border-[#E6D9C8] p-1.5 transition-colors last:border-r-0 sm:p-2 ${
                      !isLastRow ? 'border-b border-[#E6D9C8]' : ''
                    } ${
                      !cell.isCurrentMonth
                        ? 'bg-[#FAF8F6] text-[#897A76]/70'
                        : cell.isWeekend
                          ? 'bg-[#FCF7F7]'
                          : 'bg-white'
                    } ${
                      isSelected && !isToday
                        ? 'ring-1 ring-inset ring-[#923D52]/50 bg-[#F0D9D7]/22'
                        : isToday
                          ? 'bg-[#F0D9D7]/15'
                          : ''
                    }`}
                  >
                    {/* Date Number Header (clickable to view daily schedule) */}
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onChangeAnchorDate(cell.date);
                          if (window.innerWidth >= 768) {
                            setSelectedDayModalDate(cell.date);
                          }
                        }}
                        aria-label={`Open daily schedule for ${formatDisplayDate(cell.date)}`}
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold tabular-nums transition-colors sm:text-sm ${
                          isToday
                            ? 'bg-[#D99AA5]/45 text-[#923D52] ring-1 ring-[#923D52]/40'
                            : isSelected
                              ? 'bg-[#923D52] text-white'
                              : cell.isCurrentMonth
                                ? 'text-[#45363A] hover:bg-[#F0D9D7]/70 hover:text-[#923D52]'
                                : 'text-[#897A76]/70 hover:bg-[#F0D9D7]/40'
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
                          className="hidden md:inline text-[11px] font-semibold tabular-nums text-[#897A76] opacity-0 transition-opacity group-hover:opacity-100 hover:text-[#923D52]"
                        >
                          {dayOccs.length} {dayOccs.length === 1 ? 'session' : 'sessions'}
                        </button>
                      )}
                    </div>

                    {/* Desktop Event Cards inside Cell */}
                    <div className="mt-1.5 hidden md:flex flex-col gap-1">
                      {visibleOccs.map((occ) => {
                        const colors = resolveInstitutionColors(occ.institutionName, institutions);
                        return (
                          <button
                            key={occ.occurrenceKey}
                            type="button"
                            onClick={() => setSelectedOccurrence(occ)}
                            style={{
                              backgroundColor: colors.bgHex,
                              color: colors.textHex,
                              borderColor: colors.borderHex,
                            }}
                            aria-label={`${occ.studentName}, ${occ.institutionName}, ${occ.startTime} to ${occ.endTime}`}
                            className="flex w-full items-center justify-between gap-1 rounded-md border px-1.5 py-1 text-left transition-transform duration-150 hover:scale-[1.01] hover:shadow-xs focus-visible:outline-2 focus-visible:outline-[#923D52]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1 truncate text-[11px] font-bold leading-tight">
                                {occ.sessionType === 'recurring' && (
                                  <Repeat className="h-2.5 w-2.5 shrink-0 opacity-80" aria-hidden="true" />
                                )}
                                <span className="truncate">{occ.studentName}</span>
                              </div>
                              <div className="truncate text-[10px] font-semibold opacity-85 tabular-nums leading-tight">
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
                          className="mt-0.5 rounded px-1.5 py-0.5 text-left text-[11px] font-bold text-[#923D52] hover:bg-[#F0D9D7]/60"
                        >
                          +{hiddenCount} more
                        </button>
                      )}
                    </div>

                    {/* Mobile Compact Event Dots */}
                    {dayOccs.length > 0 && (
                      <div className="mt-auto flex flex-wrap items-center gap-1 pt-1 md:hidden">
                        {dayOccs.slice(0, 4).map((occ) => {
                          const colors = resolveInstitutionColors(occ.institutionName, institutions);
                          return (
                            <span
                              key={occ.occurrenceKey}
                              style={{ backgroundColor: colors.swatchHex }}
                              className="h-1.5 w-1.5 rounded-full"
                              aria-hidden="true"
                            />
                          );
                        })}
                        {dayOccs.length > 4 && (
                          <span className="text-[9px] font-bold text-[#923D52]">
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

          {/* Mobile Selected Day Agenda Panel (below compact grid on mobile) */}
          <div className="md:hidden rounded-2xl border border-[#E6D9C8] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#E6D9C8] pb-2.5">
              <div>
                <p className="text-xs font-semibold text-[#897A76]">Selected Date</p>
                <h2 className="font-display text-lg text-[#45363A]">
                  {formatDisplayDate(anchorDate)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onGoToAddSession(anchorDate)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#923D52] px-3 py-1.5 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>

            {selectedDayOccurrences.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#897A76]">
                No teaching sessions scheduled on this date.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDayOccurrences.map((occ) => {
                  const colors = resolveInstitutionColors(occ.institutionName, institutions);
                  return (
                    <button
                      key={occ.occurrenceKey}
                      type="button"
                      onClick={() => setSelectedOccurrence(occ)}
                      style={{
                        backgroundColor: colors.bgHex,
                        color: colors.textHex,
                        borderColor: colors.borderHex,
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{occ.studentName}</p>
                        <p className="truncate text-xs opacity-85">
                          {occ.institutionName} · {occ.sessionType === 'recurring' ? 'Recurring' : 'One-Time'}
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

          {/* Institution Legend Footer */}
          {institutions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6D9C8] bg-white px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                <span className="font-semibold text-[#897A76]">Institutions:</span>
                {institutions.map((inst) => {
                  const colors = resolveInstitutionColors(inst.name, institutions);
                  return (
                    <span key={inst.key} className="inline-flex items-center gap-1.5 text-[#45363A]">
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
              <span className="inline-flex items-center gap-1.5 text-[#897A76]">
                <Repeat className="h-3 w-3 text-[#405C48]" aria-hidden="true" />
                <span>Recurring series</span>
              </span>
            </div>
          )}
        </section>
      )}

      {/* ==================== WEEK VIEW (16:9 TIMETABLE FOR SELECTED WEEK) ==================== */}
      {viewMode === 'week' && (
        <section aria-label="Weekly teaching schedule" className="space-y-3 print:space-y-0">
          <div className="overflow-x-auto rounded-2xl border border-[#E6D9C8] bg-white shadow-xs print:overflow-visible print:rounded-lg print:shadow-none">
            <div
              data-testid="weekly-timetable-slide"
              className="flex min-w-[860px] flex-col bg-white aspect-[16/9] print:min-w-0 print:w-full"
            >
              {/* Slide Header Band */}
              <div className="flex items-center justify-between border-b border-[#E6D9C8] bg-[#923D52] px-6 py-3.5 text-white shrink-0">
                <div className="flex items-baseline gap-3">
                  <h2 className="font-display text-lg sm:text-xl">My Teaching Calendar</h2>
                  <span className="font-accent text-sm italic text-[#F0D9D7]">
                    {formatDisplayDate(weekDates[0])} – {formatDisplayDate(weekDates[6])}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-[#F0D9D7] tabular-nums">
                  <span>
                    <strong className="text-white">{weekOccurrences.length}</strong> sessions this week
                  </span>
                </div>
              </div>

              {/* Column Headers: Time + Mon..Sun with actual dates */}
              <div className="grid grid-cols-[62px_repeat(7,minmax(0,1fr))] border-b border-[#E6D9C8] bg-[#FAF8F6] shrink-0">
                <div className="flex items-center justify-center border-r border-[#E6D9C8] py-2 text-[11px] font-bold text-[#897A76]">
                  Time
                </div>
                {weekDates.map((dateStr, idx) => {
                  const parts = parseDateParts(dateStr)!;
                  const dayLabel = DAY_SHORT_EN[DAYS_OF_WEEK[idx]];
                  const isToday = dateStr === todayDate;
                  return (
                    <div
                      key={dateStr}
                      className={`flex items-center justify-between border-r border-[#E6D9C8] px-2.5 py-2 last:border-r-0 ${
                        idx >= 5 ? 'bg-[#F0D9D7]/25' : ''
                      }`}
                    >
                      <span className="text-xs font-bold text-[#45363A]">{dayLabel}</span>
                      <span
                        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums ${
                          isToday
                            ? 'bg-[#923D52] text-white'
                            : 'text-[#897A76]'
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
                    <div className="relative border-r border-[#E6D9C8] bg-[#FAF8F6]">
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
                            <span className="bg-white/95 px-1 text-[10px] font-semibold tabular-nums text-[#897A76]">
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
                          className={`relative border-r border-[#E6D9C8]/80 last:border-r-0 ${
                            colIdx >= 5 ? 'bg-[#F0D9D7]/10' : ''
                          }`}
                        >
                          {hourTicks.slice(0, -1).map((hour, idx) => {
                            const topPercent = (idx / totalHoursSpan) * 100;
                            const halfPercent = ((idx + 0.5) / totalHoursSpan) * 100;
                            return (
                              <div key={hour}>
                                <div
                                  style={{ top: `${topPercent}%` }}
                                  className="pointer-events-none absolute inset-x-0 border-t border-[#E6D9C8]/75"
                                />
                                <div
                                  style={{ top: `${halfPercent}%` }}
                                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#E6D9C8]/45"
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
                                  borderColor: colors.borderHex,
                                }}
                                aria-label={`${occ.studentName}, ${occ.institutionName}, ${occ.startTime} to ${occ.endTime}`}
                                className={`absolute inset-x-1 flex flex-col justify-between overflow-hidden rounded-lg border px-2 text-left transition-transform duration-150 hover:z-10 hover:scale-[1.01] hover:shadow-xs ${
                                  isCompact ? 'py-0.5' : 'py-1.5'
                                }`}
                              >
                                <div className="min-w-0 w-full">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="truncate text-[11px] font-bold leading-tight">
                                      {occ.studentName}
                                    </span>
                                    {occ.sessionType === 'recurring' && (
                                      <Repeat className="h-2.5 w-2.5 shrink-0 opacity-75" aria-hidden="true" />
                                    )}
                                  </div>
                                  <div className="truncate text-[10px] font-semibold opacity-85 leading-tight">
                                    {isCompact
                                      ? `${occ.startTime}–${occ.endTime} · ${occ.institutionName}`
                                      : occ.institutionName}
                                  </div>
                                </div>

                                {!isCompact && (
                                  <div className="truncate text-[10px] font-semibold tabular-nums opacity-85 leading-none">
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
        <section aria-label="Chronological teaching agenda" className="space-y-4">
          {agendaGroups.length === 0 ? (
            <div className="rounded-2xl border border-[#E6D9C8] bg-white px-6 py-14 text-center">
              <BotanicalEmptyIllustration className="mx-auto h-20 w-28" />
              <p className="mt-2 font-display text-xl text-[#45363A]">
                No Sessions in {formatMonthYearTitle(currentYear, currentMonth)}
              </p>
              <p className="mt-1 text-sm text-[#897A76]">
                Navigate to another month or add a new teaching session.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {agendaGroups.map((group) => {
                const isToday = group.date === todayDate;
                return (
                  <div
                    key={group.date}
                    className="overflow-hidden rounded-2xl border border-[#E6D9C8] bg-white shadow-2xs"
                  >
                    <div className="flex items-center justify-between border-b border-[#E6D9C8] bg-[#FAF8F6] px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <CalendarIcon className="h-4 w-4 text-[#923D52]" aria-hidden="true" />
                        <h2 className="font-display text-lg text-[#45363A]">
                          {formatDisplayDate(group.date)}
                        </h2>
                        {isToday && (
                          <span className="text-xs font-bold text-[#923D52]">· Today</span>
                        )}
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-[#897A76]">
                        {group.items.length} {group.items.length === 1 ? 'session' : 'sessions'}
                      </span>
                    </div>

                    <div className="divide-y divide-[#E6D9C8]/70">
                      {group.items.map((occ) => {
                        const colors = resolveInstitutionColors(occ.institutionName, institutions);
                        return (
                          <button
                            key={occ.occurrenceKey}
                            type="button"
                            onClick={() => setSelectedOccurrence(occ)}
                            className="flex w-full flex-col gap-2 px-5 py-3.5 text-left transition-colors hover:bg-[#FAF8F6] sm:flex-row sm:items-center sm:justify-between"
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
                                  <span className="text-sm font-bold text-[#45363A]">
                                    {occ.studentName}
                                  </span>
                                  <span className="text-xs font-semibold text-[#897A76]">
                                    · {occ.institutionName}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#405C48]">
                                    {occ.sessionType === 'recurring' ? (
                                      <>
                                        · <Repeat className="h-3 w-3" aria-hidden="true" /> Recurring
                                      </>
                                    ) : (
                                      '· One-Time'
                                    )}
                                  </span>
                                </div>
                                {occ.notes && (
                                  <p className="truncate text-xs text-[#897A76]">{occ.notes}</p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-4 pl-7 sm:pl-0 shrink-0">
                              {occ.price !== undefined && (
                                <span className="text-xs font-bold tabular-nums text-[#923D52]">
                                  {formatRupiah(occ.price)}
                                </span>
                              )}
                              <div className="flex items-center gap-1.5 text-xs font-bold tabular-nums text-[#45363A]">
                                <Clock className="h-3.5 w-3.5 text-[#C4A36A]" aria-hidden="true" />
                                <span>
                                  {occ.startTime} – {occ.endTime}
                                </span>
                                <span className="font-normal text-[#897A76]">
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

      {/* Daily Schedule Drawer / Modal (when clicking a date cell or "+ more") */}
      {selectedDayModalDate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="daily-schedule-title"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#45363A]/45 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedDayModalDate(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E6D9C8] bg-white p-6 shadow-xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E6D9C8] pb-4">
              <div>
                <p className="font-accent text-sm italic text-[#923D52]">Daily Schedule</p>
                <h2 id="daily-schedule-title" className="font-display text-2xl text-[#45363A]">
                  {formatDisplayDate(selectedDayModalDate)}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close daily schedule"
                onClick={() => setSelectedDayModalDate(null)}
                className="rounded-lg p-1.5 text-[#897A76] hover:bg-[#F0D9D7]/60 hover:text-[#923D52]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {selectedDayOccurrences.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm font-semibold text-[#45363A]">
                    No sessions scheduled on this date
                  </p>
                  <p className="mt-1 text-xs text-[#897A76]">
                    Enjoy your open time, or schedule a new one-time or recurring lesson.
                  </p>
                </div>
              ) : (
                selectedDayOccurrences.map((occ) => {
                  const colors = resolveInstitutionColors(occ.institutionName, institutions);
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
                        borderColor: colors.borderHex,
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-transform hover:scale-[1.01]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          {occ.sessionType === 'recurring' && (
                            <Repeat className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span className="truncate text-sm font-bold">{occ.studentName}</span>
                        </div>
                        <p className="truncate text-xs opacity-90">
                          {occ.institutionName} · {occ.sessionType === 'recurring' ? 'Recurring' : 'One-Time'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold tabular-nums">
                          {occ.startTime} – {occ.endTime}
                        </p>
                        {occ.price !== undefined && (
                          <p className="text-[11px] font-semibold tabular-nums opacity-85">
                            {formatRupiah(occ.price)}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E6D9C8] pt-4">
              <button
                type="button"
                onClick={() => {
                  const d = selectedDayModalDate;
                  setSelectedDayModalDate(null);
                  onGoToAddSession(d);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#923D52] px-4 py-2 text-xs font-bold text-white hover:bg-[#7D3245]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Session on This Date</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedDayModalDate(null)}
                className="rounded-lg border border-[#DDD0BE] bg-white px-4 py-2 text-xs font-semibold text-[#45363A]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session Detail Modal */}
      {selectedOccurrence && (
        <SessionDetailModal
          occurrence={selectedOccurrence}
          allSessions={sessions}
          institutions={institutions}
          onClose={() => setSelectedOccurrence(null)}
          onEditEntireSeries={onEditEntireSeries}
          onUpdateSingleOccurrence={onUpdateSingleOccurrence}
          onCancelSingleOccurrence={onCancelSingleOccurrence}
          onDeleteSingleOccurrence={onDeleteSingleOccurrence}
          onDeleteEntireSeries={onDeleteEntireSeries}
        />
      )}
    </div>
  );
}

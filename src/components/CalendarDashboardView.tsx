import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Play,
  Plus,
  Printer,
  Repeat,
  X,
} from 'lucide-react';
import frogMascot from '../assets/images/mascot_frog_tutor_1797755734187.jpg';
import giraffeMascot from '../assets/images/mascot_giraffe_routine_1797755735391.jpg';
import penguinMascot from '../assets/images/mascot_penguin_study_1797755733067.jpg';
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
    return 'HD as Tutor';
  }, [viewMode, weekDates]);

  const pickMascotForOccurrence = (occ: MaterializedOccurrence) => {
    if (occ.occurrenceKind === 'extra' || occ.occurrenceKind === 'moved') return frogMascot;
    if (occ.sessionType === 'recurring') return giraffeMascot;
    return penguinMascot;
  };

  if (sessions.length === 0) {
    return (
      <section
        aria-label="Selamat datang kalender kosong"
        className="om-card mx-auto flex max-w-2xl flex-col items-center justify-center rounded-3xl px-6 py-14 text-center sm:py-16"
      >
        <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-[#E3F4FF] ring-4 ring-[#7BCBFF]/85 shadow-sm">
          <img
            src="/assets/aistudio/download__27__0ba75abb.jpeg"
            alt="HD as Tutor"
            referrerPolicy="no-referrer"
            className="h-full w-full scale-105 object-contain mix-blend-multiply select-none animate-puppy-swing"
          />
        </div>
        <p className="mt-5 text-sm font-extrabold text-[#229EF2]">HD as Tutor</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#233044] sm:text-4xl text-balance">
          Belum Ada Jadwal Mengajar
        </h1>
        <p className="mt-3 max-w-md text-sm font-semibold leading-relaxed text-[#64748B]">
          Jadwalkan kelas satu kali atau les privat rutin mingguan. Jadwal yang bentrok akan
          terdeteksi otomatis di setiap tanggal.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onGoToAddSession(todayDate)}
            className="om-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold text-white transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#229EF2]"
          >
            <CalendarPlus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            <span>Tambah Sesi Pertama</span>
          </button>
        </div>

        <div className="mt-10 grid w-full max-w-md grid-cols-3 gap-3">
          <div className="overflow-hidden rounded-2xl bg-[#7FD128] p-2 shadow-sm">
            <img
              src={frogMascot}
              alt="Jadwal fleksibel"
              referrerPolicy="no-referrer"
              className="aspect-square w-full rounded-xl object-cover object-bottom"
            />
          </div>
          <div className="overflow-hidden rounded-2xl bg-[#45B8FC] p-2 shadow-sm">
            <img
              src={penguinMascot}
              alt="Sesi satu kali"
              referrerPolicy="no-referrer"
              className="aspect-square w-full rounded-xl object-cover"
            />
          </div>
          <div className="overflow-hidden rounded-2xl bg-[#8572F7] p-2 shadow-sm">
            <img
              src={giraffeMascot}
              alt="Kelas rutin"
              referrerPolicy="no-referrer"
              className="aspect-square w-full rounded-xl object-cover"
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6 print:space-y-0">
      {/* ==================== TOP PROFILE & CONTROLS HEADER ==================== */}
      <section aria-label="Header dan kontrol kalender" className="no-print space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          {/* Mascot Avatar + Tutor Label + Month Title */}
          <div className="flex min-w-0 items-center gap-4 md:flex-1">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E3F4FF] ring-4 ring-[#7BCBFF]/85 shadow-sm sm:h-24 sm:w-24">
              <img
                src="/assets/aistudio/download__27__0ba75abb.jpeg"
                alt="HD as Tutor"
                referrerPolicy="no-referrer"
                className="h-full w-full scale-105 object-contain mix-blend-multiply select-none animate-puppy-swing"
              />
            </div>

            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-extrabold text-[#229EF2] sm:text-base whitespace-nowrap truncate">
                {headerSubtitle}
              </p>
              <h1
                data-testid="calendar-month-heading"
                className="font-display text-2xl font-semibold tracking-tight text-[#233044] sm:text-4xl leading-tight whitespace-nowrap truncate"
              >
                {formatMonthYearTitle(currentYear, currentMonth)}
              </h1>
            </div>
          </div>

          {/* Right Controls: Pill Navigation & View Switcher — locked so month changes never shift buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 md:flex-nowrap">
            <div className="om-card-soft inline-flex items-center rounded-full p-1 shrink-0">
              <button
                type="button"
                aria-label={viewMode === 'week' ? 'Minggu sebelumnya' : 'Bulan sebelumnya'}
                onClick={handleNavigatePrev}
                className="rounded-full p-2 text-[#233044] transition-colors hover:bg-[#E8F6FF] hover:text-[#229EF2]"
              >
                <ChevronLeft className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="px-3 py-1.5 text-xs font-extrabold text-[#233044] transition-colors hover:text-[#229EF2] whitespace-nowrap shrink-0"
              >
                Hari Ini
              </button>
              <button
                type="button"
                aria-label={viewMode === 'week' ? 'Minggu berikutnya' : 'Bulan berikutnya'}
                onClick={handleNavigateNext}
                className="rounded-full p-2 text-[#233044] transition-colors hover:bg-[#E8F6FF] hover:text-[#229EF2]"
              >
                <ChevronRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              </button>
            </div>

            <div
              role="group"
              aria-label="Mode tampilan kalender"
              className="om-card-soft inline-flex items-center gap-1 rounded-full p-1"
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
                    className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition-all whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#229EF2] text-white shadow-sm'
                        : 'text-[#64748B] hover:text-[#233044]'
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
              className="om-card-soft inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-[#233044] transition-colors hover:bg-[#E8F6FF] hover:text-[#229EF2] whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5 text-[#229EF2]" aria-hidden="true" />
              <span>Cetak / PDF</span>
            </button>

            <button
              type="button"
              onClick={() => onGoToAddSession(anchorDate)}
              className="om-btn-primary hidden lg:inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-white transition-transform hover:scale-[1.02] whitespace-nowrap shrink-0 sm:text-sm"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
              <span>Tambah Sesi</span>
            </button>
          </div>
        </div>

        {/* Onion Math style rounded notification bar for pending schedules */}
        {monthlyStats.pausedCount > 0 && (
          <button
            type="button"
            onClick={onGoToManageSessions}
            className="om-card-soft flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-3 text-left transition-transform duration-150 hover:scale-[1.005] focus-visible:outline-2 focus-visible:outline-[#229EF2]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFF2E0] text-[#E68A00]">
                <AlertCircle className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              </span>
              <span className="truncate text-sm font-bold text-[#233044]">
                {monthlyStats.pausedCount} jadwal pending
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#229EF2] shrink-0">
              <span>Kelola Jadwal</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        )}

        {/* ==================== COLORFUL ONION MATH BENTO KPI CARDS ==================== */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* Card 1: Vibrant Lime Green + Frog Mascot */}
          <div className="om-card-lime relative flex min-h-[136px] items-center justify-between overflow-hidden rounded-3xl p-5 text-white md:col-span-5">
            <div className="relative z-10 flex flex-col items-start justify-between space-y-2.5">
              <div>
                <p className="text-sm font-extrabold text-white/95">Sesi Bulan Ini</p>
                <p
                  data-testid="stat-month-sessions"
                  className="font-display mt-0.5 text-4xl font-semibold leading-none tabular-nums tracking-tight"
                >
                  {monthlyStats.totalSessions}
                </p>
                <p className="mt-1 text-xs font-bold text-white/90 tabular-nums">
                  {monthlyStats.recurringOccurrences} rutin · {monthlyStats.oneTimeSessions} sekali
                </p>
              </div>
              <button
                type="button"
                onClick={() => onGoToAddSession(anchorDate)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-[#478D0A] shadow-sm transition-transform hover:scale-[1.03] active:scale-[0.98]"
              >
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>
            <img
              src={frogMascot}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute -bottom-2 right-0 h-36 w-36 object-cover object-bottom sm:h-40 sm:w-40"
              style={{
                maskImage: 'radial-gradient(ellipse 88% 92% at 68% 78%, black 52%, transparent 96%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 88% 92% at 68% 78%, black 52%, transparent 96%)',
              }}
            />
          </div>

          {/* Card 2: Periwinkle Purple + Giraffe Mascot (Total Pendapatan) */}
          <div className="om-card-purple relative flex min-h-[136px] items-center justify-between overflow-hidden rounded-3xl p-5 text-white md:col-span-4">
            <div className="relative z-10 flex flex-col items-start justify-between space-y-2.5">
              <div>
                <p className="text-sm font-extrabold text-white/95">Total Pendapatan</p>
                <p
                  data-testid="stat-month-income"
                  className="font-display mt-0.5 text-2xl font-semibold leading-tight tabular-nums sm:text-3xl"
                >
                  {formatRupiah(monthlyStats.monthlyIncome)}
                </p>
                <p className="mt-1 text-xs font-bold text-white/90">dari sesi bulan ini</p>
              </div>
              <button
                type="button"
                onClick={onGoToManageSessions}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-[#5D4CD6] shadow-sm transition-transform hover:scale-[1.03] active:scale-[0.98]"
              >
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Kelola</span>
              </button>
            </div>
            <img
              src={giraffeMascot}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute -bottom-3 -right-2 h-36 w-36 object-cover sm:h-40 sm:w-40"
              style={{
                maskImage: 'radial-gradient(ellipse 86% 90% at 72% 72%, black 54%, transparent 96%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 86% 90% at 72% 72%, black 54%, transparent 96%)',
              }}
            />
          </div>

          {/* Card 3: Bright Sky Blue + Penguin Mascot (Jam / Siswa / Lembaga) */}
          <div className="om-card-sky relative flex min-h-[136px] items-center justify-between overflow-hidden rounded-3xl p-5 text-white md:col-span-3">
            <div className="relative z-10 flex flex-col justify-between space-y-2">
              <div>
                <p className="text-xs font-extrabold text-white/95">Jam Mengajar</p>
                <p
                  data-testid="stat-month-hours"
                  className="font-display mt-0.5 text-2xl font-semibold leading-tight tabular-nums sm:text-3xl"
                >
                  {monthlyStats.totalHoursLabel}
                </p>
                <p className="text-[11px] font-bold text-white/85 tabular-nums">
                  {monthlyStats.totalMinutes} menit
                </p>
              </div>
              <div className="flex items-center gap-2.5 text-xs font-extrabold tabular-nums">
                <span>
                  <span data-testid="stat-month-students">{monthlyStats.activeStudents}</span> siswa
                </span>
                <span aria-hidden="true" className="text-white/60">
                  ·
                </span>
                <span>
                  <span data-testid="stat-month-institutions">
                    {monthlyStats.activeInstitutions}
                  </span>{' '}
                  lembaga
                </span>
              </div>
            </div>
            <img
              src={penguinMascot}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute -bottom-3 -right-3 h-28 w-28 object-cover sm:h-32 sm:w-32"
              style={{
                maskImage: 'radial-gradient(ellipse 82% 86% at 62% 65%, black 52%, transparent 95%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 82% 86% at 62% 65%, black 52%, transparent 95%)',
              }}
            />
          </div>
        </div>
      </section>

      {/* ==================== MONTH VIEW ==================== */}
      {viewMode === 'month' && (
        <section aria-label="Kalender mengajar bulanan" className="space-y-4">
          {/* Print header */}
          <div className="hidden print:flex items-baseline justify-between border-b border-[#E4EDF7] pb-2 mb-2">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#233044]">
                Lentera Kelas App — {formatMonthYearTitle(currentYear, currentMonth)}
              </h2>
            </div>
            <p className="text-xs text-[#64748B] tabular-nums">
              {monthlyStats.totalSessions} sesi · {monthlyStats.totalHoursLabel}
            </p>
          </div>

          <div className="om-card overflow-hidden rounded-3xl print:rounded-lg print:shadow-none print:border print:border-[#E4EDF7]">
            {/* Weekday Header Row (Senin -> Minggu) */}
            <div className="grid grid-cols-7 border-b border-[#E4EDF7] bg-[#F2F7FC]">
              {DAYS_OF_WEEK.map((day, idx) => {
                const isWeekend = idx >= 5;
                return (
                  <div
                    key={day}
                    className={`border-r border-[#E4EDF7] px-2 py-3 text-center text-xs font-extrabold tracking-wide last:border-r-0 sm:px-3 ${
                      isWeekend ? 'bg-[#E9F4FF] text-[#229EF2]' : 'text-[#233044]'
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
                    className={`group relative flex min-h-[76px] md:min-h-[132px] flex-col border-r border-[#E4EDF7] p-1.5 transition-colors last:border-r-0 sm:p-2 ${
                      !isLastRow ? 'border-b border-[#E4EDF7]' : ''
                    } ${
                      !cell.isCurrentMonth
                        ? 'bg-[#F8FAFD] text-[#94A3B8]'
                        : cell.isWeekend
                          ? 'bg-[#F4F9FF]'
                          : 'bg-[#FFFFFF]'
                    } ${
                      isToday
                        ? 'bg-[#EAF6FF] ring-2 ring-inset ring-[#38B2FA]'
                        : isSelected
                          ? 'ring-2 ring-inset ring-[#7B6BF5]/60 bg-[#F4F2FF]/45'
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
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold tabular-nums transition-transform sm:text-sm ${
                          isToday
                            ? 'bg-[#229EF2] text-white shadow-sm'
                            : isSelected
                              ? 'bg-[#7B6BF5] text-white shadow-sm'
                              : cell.isCurrentMonth
                                ? 'text-[#233044] hover:bg-[#E6F5FF] hover:text-[#229EF2]'
                                : 'text-[#94A3B8] hover:bg-[#EDF3FA]'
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
                          className="hidden md:inline text-[11px] font-bold tabular-nums text-[#64748B] opacity-0 transition-opacity group-hover:opacity-100 hover:text-[#229EF2]"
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
                              borderColor: isSpecial ? '#229EF2' : colors.borderHex,
                            }}
                            aria-label={`${occ.studentName}, ${occ.institutionName}, ${occ.startTime} sampai ${occ.endTime}`}
                            className={`flex w-full items-center justify-between gap-1 rounded-xl border px-2 py-1.5 text-left transition-transform duration-150 hover:scale-[1.02] hover:shadow-sm focus-visible:outline-2 focus-visible:outline-[#229EF2] ${
                              isSpecial ? 'ring-1 ring-[#38B2FA]' : ''
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold leading-tight">
                                <div className="flex items-center gap-1 min-w-0">
                                  {occ.occurrenceKind === 'extra' ? (
                                    <CalendarPlus
                                      className="h-3 w-3 shrink-0 text-[#1486D6]"
                                      aria-hidden="true"
                                    />
                                  ) : occ.occurrenceKind === 'moved' ? (
                                    <ArrowRight
                                      className="h-3 w-3 shrink-0 text-[#1486D6]"
                                      aria-hidden="true"
                                    />
                                  ) : occ.sessionType === 'recurring' ? (
                                    <Repeat
                                      className="h-2.5 w-2.5 shrink-0 text-[#2B6A4E]"
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                  <span className="truncate">{occ.studentName}</span>
                                </div>
                                {isSpecial && (
                                  <span className="shrink-0 rounded-full bg-white px-1.5 py-px text-[9px] font-extrabold text-[#1486D6]">
                                    {occ.occurrenceKind === 'extra' ? 'Ekstra' : 'Pindah'}
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[10px] font-bold tabular-nums leading-tight opacity-85">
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
                          className="mt-0.5 rounded-lg px-1.5 py-0.5 text-left text-[11px] font-extrabold text-[#229EF2] hover:bg-[#E6F5FF]"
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
                                backgroundColor: isSpecial ? '#229EF2' : colors.swatchHex,
                              }}
                              className="h-2 w-2 rounded-full"
                              aria-hidden="true"
                            />
                          );
                        })}
                        {dayOccs.length > 4 && (
                          <span className="text-[10px] font-extrabold text-[#229EF2]">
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
          <div className="om-card md:hidden rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#E4EDF7] pb-2.5">
              <div>
                <p className="text-xs font-bold text-[#64748B]">Tanggal Dipilih</p>
                <h2 className="font-display text-lg font-semibold text-[#233044]">
                  {formatDisplayDate(anchorDate)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onGoToAddSession(anchorDate)}
                className="om-btn-primary inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-extrabold text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>

            {selectedDayOccurrences.length === 0 ? (
              <p className="py-4 text-center text-xs font-semibold text-[#64748B]">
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
                        borderColor: isSpecial ? '#229EF2' : colors.borderHex,
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-extrabold">{occ.studentName}</p>
                          {isSpecial && (
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#1486D6]">
                              {occ.occurrenceKind === 'extra' ? 'Tambahan' : 'Dipindah'}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs font-bold opacity-85">
                          {occ.institutionName} · {occ.sessionType === 'recurring' ? 'Rutin' : 'Sekali'}
                        </p>
                      </div>
                      <span className="text-xs font-extrabold tabular-nums shrink-0">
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
            <div className="om-card-soft flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                <span className="font-extrabold text-[#64748B]">Lembaga:</span>
                {institutions.map((inst) => {
                  const colors = resolveInstitutionColors(inst.name, institutions);
                  return (
                    <span key={inst.key} className="inline-flex items-center gap-1.5 text-[#233044]">
                      <span
                        style={{ backgroundColor: colors.swatchHex }}
                        className="h-3 w-3 rounded-full shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-bold">{inst.name}</span>
                    </span>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[#233044]">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <Repeat className="h-3.5 w-3.5 text-[#2B6A4E]" aria-hidden="true" />
                  <span>Jadwal rutin</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 rounded-full bg-[#38B2FA]"
                  />
                  <span>Tanggal tambahan / pindahan</span>
                </span>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ==================== WEEK VIEW (16:9 TIMETABLE) ==================== */}
      {viewMode === 'week' && (
        <section aria-label="Jadwal mengajar mingguan" className="space-y-3 print:space-y-0">
          <div className="om-card overflow-x-auto rounded-3xl print:overflow-visible print:rounded-lg print:shadow-none">
            <div
              data-testid="weekly-timetable-slide"
              className="flex min-w-[860px] flex-col bg-[#FFFFFF] aspect-[16/9] print:min-w-0 print:w-full"
            >
              {/* Slide Header Band */}
              <div className="om-card-sky flex items-center justify-between px-6 py-3.5 text-white shrink-0">
                <div className="flex items-baseline gap-3">
                  <h2 className="font-display text-lg font-semibold sm:text-xl">
                    Lentera Kelas App
                  </h2>
                  <span className="text-sm font-bold text-white/90">
                    {formatDisplayDate(weekDates[0])} – {formatDisplayDate(weekDates[6])}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs font-extrabold text-white tabular-nums">
                  <span>{weekOccurrences.length} sesi minggu ini</span>
                </div>
              </div>

              {/* Column Headers: Jam + Sen..Min */}
              <div className="grid grid-cols-[62px_repeat(7,minmax(0,1fr))] border-b border-[#E4EDF7] bg-[#F2F7FC] shrink-0">
                <div className="flex items-center justify-center border-r border-[#E4EDF7] py-2 text-xs font-extrabold text-[#64748B]">
                  Jam
                </div>
                {weekDates.map((dateStr, idx) => {
                  const parts = parseDateParts(dateStr)!;
                  const dayLabel = DAY_SHORT_ID[DAYS_OF_WEEK[idx]];
                  const isToday = dateStr === todayDate;
                  return (
                    <div
                      key={dateStr}
                      className={`flex items-center justify-between border-r border-[#E4EDF7] px-2.5 py-2 last:border-r-0 ${
                        idx >= 5 ? 'bg-[#E9F4FF]' : ''
                      }`}
                    >
                      <span className="text-xs font-extrabold text-[#233044]">{dayLabel}</span>
                      <span
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[11px] font-extrabold tabular-nums ${
                          isToday ? 'bg-[#229EF2] text-white' : 'text-[#64748B]'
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
                    <div className="relative border-r border-[#E4EDF7] bg-[#F8FAFD]">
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
                            <span className="bg-white px-1 text-[11px] font-bold tabular-nums text-[#64748B]">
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
                          className={`relative border-r border-[#E4EDF7] last:border-r-0 ${
                            colIdx >= 5 ? 'bg-[#F4F9FF]' : ''
                          }`}
                        >
                          {hourTicks.slice(0, -1).map((hour, idx) => {
                            const topPercent = (idx / totalHoursSpan) * 100;
                            const halfPercent = ((idx + 0.5) / totalHoursSpan) * 100;
                            return (
                              <div key={hour}>
                                <div
                                  style={{ top: `${topPercent}%` }}
                                  className="pointer-events-none absolute inset-x-0 border-t border-[#E4EDF7]"
                                />
                                <div
                                  style={{ top: `${halfPercent}%` }}
                                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#E4EDF7]/80"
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
                                  borderColor: isSpecial ? '#229EF2' : colors.borderHex,
                                }}
                                aria-label={`${occ.studentName}, ${occ.institutionName}, ${occ.startTime} sampai ${occ.endTime}`}
                                className={`absolute inset-x-1 flex flex-col justify-between overflow-hidden rounded-xl border px-2 text-left transition-transform duration-150 hover:z-10 hover:scale-[1.02] hover:shadow-sm ${
                                  isCompact ? 'py-0.5' : 'py-1.5'
                                } ${isSpecial ? 'ring-1 ring-[#38B2FA]' : ''}`}
                              >
                                <div className="min-w-0 w-full">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="truncate text-[11px] font-extrabold leading-tight">
                                      {occ.studentName}
                                    </span>
                                    {isSpecial ? (
                                      <span className="rounded-full bg-white px-1.5 text-[9px] font-extrabold text-[#1486D6] shrink-0">
                                        {occ.occurrenceKind === 'extra' ? 'Ekstra' : 'Pindah'}
                                      </span>
                                    ) : occ.sessionType === 'recurring' ? (
                                      <Repeat
                                        className="h-2.5 w-2.5 shrink-0 text-[#2B6A4E]"
                                        aria-hidden="true"
                                      />
                                    ) : null}
                                  </div>
                                  <div className="truncate text-[10px] font-bold leading-tight opacity-85">
                                    {isCompact
                                      ? `${occ.startTime}–${occ.endTime} · ${occ.institutionName}`
                                      : occ.institutionName}
                                  </div>
                                </div>

                                {!isCompact && (
                                  <div className="truncate text-[10px] font-extrabold tabular-nums leading-none">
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

      {/* ==================== AGENDA VIEW (ONION MATH COURSE LIST STYLE) ==================== */}
      {viewMode === 'agenda' && (
        <section aria-label="Agenda mengajar kronologis" className="space-y-4">
          {agendaGroups.length === 0 ? (
            <div className="om-card rounded-3xl px-6 py-14 text-center">
              <img
                src={penguinMascot}
                alt="Belum ada sesi"
                referrerPolicy="no-referrer"
                className="mx-auto h-24 w-24 rounded-3xl object-cover shadow-sm"
              />
              <p className="mt-4 font-display text-xl font-semibold text-[#233044]">
                Tidak Ada Sesi di {formatMonthYearTitle(currentYear, currentMonth)}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#64748B]">
                Pindah ke bulan lain atau tambahkan sesi mengajar baru.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {agendaGroups.map((group) => {
                const isToday = group.date === todayDate;
                return (
                  <div key={group.date} className="om-card overflow-hidden rounded-3xl">
                    <div className="flex items-center justify-between border-b border-[#E4EDF7] bg-[#F4F9FF] px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <CalendarIcon className="h-4 w-4 text-[#229EF2]" aria-hidden="true" />
                        <h2 className="font-display text-base font-semibold text-[#233044]">
                          {formatDisplayDate(group.date)}
                        </h2>
                        {isToday && (
                          <span className="rounded-full bg-[#229EF2] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                            Hari Ini
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-extrabold tabular-nums text-[#64748B]">
                        {group.items.length} sesi
                      </span>
                    </div>

                    <div className="divide-y divide-[#EDF3FA]">
                      {group.items.map((occ) => {
                        const colors = resolveInstitutionColors(occ.institutionName, institutions);
                        const thumb = pickMascotForOccurrence(occ);
                        return (
                          <button
                            key={occ.occurrenceKey}
                            type="button"
                            onClick={() => setSelectedOccurrence(occ)}
                            className="flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F7FBFF] sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-center gap-4 min-w-0">
                              <img
                                src={thumb}
                                alt=""
                                aria-hidden="true"
                                referrerPolicy="no-referrer"
                                className="h-14 w-14 shrink-0 rounded-2xl object-cover shadow-xs"
                              />
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-display text-base font-semibold text-[#233044]">
                                    {occ.studentName}
                                  </span>
                                  <span
                                    style={{
                                      backgroundColor: colors.bgHex,
                                      color: colors.textHex,
                                    }}
                                    className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold"
                                  >
                                    {occ.institutionName}
                                  </span>
                                  {occ.occurrenceKind === 'extra' ? (
                                    <span className="rounded-full bg-[#E6F5FF] px-2 py-0.5 text-[11px] font-extrabold text-[#1486D6]">
                                      Tambahan
                                    </span>
                                  ) : occ.occurrenceKind === 'moved' ? (
                                    <span className="rounded-full bg-[#E6F5FF] px-2 py-0.5 text-[11px] font-extrabold text-[#1486D6]">
                                      Dipindah
                                    </span>
                                  ) : occ.sessionType === 'recurring' ? (
                                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#2B6A4E]">
                                      <Repeat className="h-3 w-3" aria-hidden="true" /> Rutin
                                    </span>
                                  ) : null}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#64748B] tabular-nums">
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5 text-[#229EF2]" aria-hidden="true" />
                                    {occ.startTime} – {occ.endTime} ({formatDurationLabel(occ.durationMinutes)})
                                  </span>
                                  {occ.notes && (
                                    <span className="truncate">· {occ.notes}</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {occ.price !== undefined && (
                              <span className="font-display text-lg font-semibold tabular-nums text-[#F05E5B] shrink-0 pl-[72px] sm:pl-0">
                                {formatRupiah(occ.price)}
                              </span>
                            )}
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

      {/* Daily Schedule Modal */}
      {selectedDayModalDate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="daily-schedule-title"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#233044]/40 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedDayModalDate(null)}
        >
          <div
            className="om-card w-full max-w-lg rounded-3xl p-6 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E4EDF7] pb-4">
              <div>
                <p className="text-xs font-extrabold text-[#229EF2]">Jadwal Harian</p>
                <h2
                  id="daily-schedule-title"
                  className="font-display text-2xl font-semibold text-[#233044]"
                >
                  {formatDisplayDate(selectedDayModalDate)}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup jadwal harian"
                onClick={() => setSelectedDayModalDate(null)}
                className="rounded-full bg-[#F4F8FC] p-2 text-[#64748B] hover:bg-[#E6F5FF] hover:text-[#229EF2]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {selectedDayOccurrences.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm font-extrabold text-[#233044]">
                    Belum ada jadwal pada tanggal ini
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#64748B]">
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
                        borderColor: isSpecial ? '#229EF2' : colors.borderHex,
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-transform hover:scale-[1.01]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          {occ.sessionType === 'recurring' && !isSpecial && (
                            <Repeat className="h-3.5 w-3.5 shrink-0 text-[#2B6A4E]" aria-hidden="true" />
                          )}
                          <span className="truncate font-display text-sm font-semibold">
                            {occ.studentName}
                          </span>
                          {isSpecial && (
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#1486D6]">
                              {occ.occurrenceKind === 'extra' ? 'Tambahan' : 'Dipindah'}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs font-bold opacity-85">
                          {occ.institutionName} · {occ.sessionType === 'recurring' ? 'Rutin' : 'Sekali'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-extrabold tabular-nums">
                          {occ.startTime} – {occ.endTime}
                        </p>
                        {occ.price !== undefined && (
                          <p className="text-xs font-extrabold tabular-nums text-[#E54D4A]">
                            {formatRupiah(occ.price)}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E4EDF7] pt-4">
              <button
                type="button"
                onClick={() => {
                  const d = selectedDayModalDate;
                  setSelectedDayModalDate(null);
                  onGoToAddSession(d);
                }}
                className="om-btn-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Sesi di Tanggal Ini</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedDayModalDate(null)}
                className="rounded-full border border-[#DCE8F5] bg-white px-5 py-2 text-xs font-extrabold text-[#233044] hover:bg-[#F4F8FC]"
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

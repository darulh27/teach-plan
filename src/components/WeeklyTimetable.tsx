import { useMemo, useState } from 'react';
import { Maximize2, Minimize2, Printer, X } from 'lucide-react';
import { DAYS_OF_WEEK, DayOfWeek, TeachingSession } from '../types/schedule';
import {
  buildInstitutionColorMap,
  computeTimetableHourRange,
  computeWeeklyStats,
  formatDurationLabel,
  formatRupiah,
  normalizeInstitutionKey,
  timeToMinutes,
} from '../utils/scheduleLogic';

interface WeeklyTimetableProps {
  sessions: TeachingSession[];
  onEditSession?: (session: TeachingSession) => void;
  onDeactivateSession?: (id: string) => void;
}

export function WeeklyTimetable({
  sessions,
  onEditSession,
  onDeactivateSession,
}: WeeklyTimetableProps) {
  const [selectedSession, setSelectedSession] = useState<TeachingSession | null>(null);
  const [isPresentationMode, setIsPresentationMode] = useState(false);

  const stats = useMemo(() => computeWeeklyStats(sessions), [sessions]);
  const institutionMap = useMemo(() => buildInstitutionColorMap(sessions), [sessions]);
  const { startHour, endHour } = useMemo(() => computeTimetableHourRange(sessions), [sessions]);

  const totalHoursSpan = Math.max(1, endHour - startHour);
  const totalRangeMinutes = totalHoursSpan * 60;
  const startRangeMinutes = startHour * 60;

  const hourTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let h = startHour; h <= endHour; h += 1) {
      ticks.push(h);
    }
    return ticks;
  }, [startHour, endHour]);

  const sessionsByDay = useMemo(() => {
    const grouped = new Map<DayOfWeek, TeachingSession[]>();
    for (const day of DAYS_OF_WEEK) {
      grouped.set(day, []);
    }
    for (const session of sessions) {
      const list = grouped.get(session.day);
      if (list) {
        list.push(session);
      }
    }
    for (const [, list] of grouped) {
      list.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    }
    return grouped;
  }, [sessions]);

  const institutions = useMemo(() => Array.from(institutionMap.values()), [institutionMap]);

  return (
    <section
      aria-label="Jadwal Mingguan 16:9"
      className={
        isPresentationMode
          ? 'fixed inset-0 z-50 flex flex-col justify-center bg-slate-950/90 p-4 sm:p-8'
          : 'space-y-3'
      }
    >
      {/* Toolbar above slide */}
      <div
        className={`no-print flex flex-wrap items-center justify-between gap-3 ${
          isPresentationMode ? 'mx-auto w-full max-w-[1360px] text-white' : ''
        }`}
      >
        <div>
          <h2
            className={`font-display text-lg font-bold tracking-tight sm:text-xl ${
              isPresentationMode ? 'text-white' : 'text-slate-900'
            }`}
          >
            Weekly Timetable
          </h2>
          <p
            className={`text-xs sm:text-sm ${
              isPresentationMode ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            Tata letak presentasi 16:9 · Klik kartu sesi untuk detail lengkap
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isPresentationMode
                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cetak / PDF</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPresentationMode((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isPresentationMode
                ? 'border-blue-500 bg-blue-900 text-white hover:bg-blue-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {isPresentationMode ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tutup Layar Penuh</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mode Presentasi</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 16:9 Presentation Slide Frame */}
      <div
        className={`${
          isPresentationMode ? 'mx-auto w-full max-w-[1360px]' : 'w-full'
        } overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm`}
      >
        <div
          data-testid="weekly-timetable-slide"
          className="flex min-w-[860px] flex-col bg-white aspect-[16/9]"
        >
          {/* Slide Header Band (PowerPoint-style header) */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-blue-950 px-6 py-3.5 text-white shrink-0">
            <div className="flex items-baseline gap-3">
              <h3 className="font-display text-base font-bold tracking-tight sm:text-lg">
                My Teaching Schedule
              </h3>
              <span className="text-xs text-blue-200">Senin – Minggu</span>
            </div>

            <div className="flex items-center gap-4 text-xs text-blue-100 tabular-nums">
              <span>
                <strong className="font-semibold text-white">{stats.totalSessions}</strong> sesi
              </span>
              <span aria-hidden="true" className="text-blue-400">
                ·
              </span>
              <span>
                <strong className="font-semibold text-white">{stats.totalHoursLabel}</strong> / minggu
              </span>
              <span aria-hidden="true" className="text-blue-400">
                ·
              </span>
              <span>
                <strong className="font-semibold text-white">{stats.uniqueInstitutions}</strong> lembaga
              </span>
            </div>
          </div>

          {/* Column Headers: Time Gutter + Senin..Minggu */}
          <div className="grid grid-cols-[62px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50/80 shrink-0">
            <div className="flex items-center justify-center border-r border-slate-200 py-2 text-[11px] font-semibold text-slate-500">
              Waktu
            </div>
            {DAYS_OF_WEEK.map((day) => {
              const count = sessionsByDay.get(day)?.length ?? 0;
              return (
                <div
                  key={day}
                  className="flex items-center justify-between border-r border-slate-200/80 px-2.5 py-2 last:border-r-0"
                >
                  <span className="font-display text-xs font-bold text-slate-800">{day}</span>
                  {count > 0 && (
                    <span className="font-mono text-[10px] font-medium tabular-nums text-slate-400">
                      {count}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Timetable Body Area */}
          <div className="relative flex-1 min-h-[420px] grid grid-cols-[62px_repeat(7,minmax(0,1fr))] overflow-hidden">
            {/* Left Vertical Time Axis */}
            <div className="relative border-r border-slate-200 bg-slate-50/40">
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
                    <span className="bg-slate-50/95 px-1 font-mono text-[10px] font-medium tabular-nums text-slate-500">
                      {String(hour).padStart(2, '0')}:00
                    </span>
                  </div>
                );
              })}
            </div>

            {/* 7 Day Columns */}
            {DAYS_OF_WEEK.map((day) => {
              const daySessions = sessionsByDay.get(day) ?? [];
              return (
                <div
                  key={day}
                  data-testid={`day-column-${day}`}
                  className="relative border-r border-slate-100 last:border-r-0"
                >
                  {/* Background hour gridlines */}
                  {hourTicks.slice(0, -1).map((hour, idx) => {
                    const topPercent = (idx / totalHoursSpan) * 100;
                    const halfPercent = ((idx + 0.5) / totalHoursSpan) * 100;
                    return (
                      <div key={hour}>
                        <div
                          style={{ top: `${topPercent}%` }}
                          className="pointer-events-none absolute inset-x-0 border-t border-slate-200/75"
                        />
                        <div
                          style={{ top: `${halfPercent}%` }}
                          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-100"
                        />
                      </div>
                    );
                  })}

                  {/* Scheduled Session Cards */}
                  {daySessions.map((session) => {
                    const startMins = timeToMinutes(session.startTime);
                    const duration = Math.max(15, session.durationMinutes);
                    const topPercent = Math.max(
                      0,
                      ((startMins - startRangeMinutes) / totalRangeMinutes) * 100,
                    );
                    const heightPercent = Math.min(
                      100 - topPercent,
                      (duration / totalRangeMinutes) * 100,
                    );

                    const instEntry = institutionMap.get(
                      normalizeInstitutionKey(session.institutionName),
                    );
                    const theme = instEntry?.theme;
                    const isCompact = duration <= 70;
                    const isVeryCompact = duration <= 40;

                    return (
                      <button
                        key={session.id}
                        type="button"
                        onClick={() => setSelectedSession(session)}
                        aria-label={`${session.studentName}, ${session.institutionName}, ${session.day} ${session.startTime} sampai ${session.endTime}`}
                        style={{
                          top: `calc(${topPercent}% + 1.5px)`,
                          height: `calc(${heightPercent}% - 3px)`,
                        }}
                        className={`group absolute inset-x-1 flex flex-col justify-between overflow-hidden rounded-md border px-2 text-left transition-transform duration-150 hover:z-10 hover:scale-[1.01] hover:shadow-sm focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-blue-700 ${
                          isCompact ? 'py-0.5' : 'py-1.5'
                        } ${
                          theme
                            ? `${theme.bg} ${theme.border}`
                            : 'border-blue-200 bg-blue-50'
                        }`}
                      >
                        <div className="min-w-0 w-full">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`truncate font-display font-bold leading-tight ${
                                isVeryCompact ? 'text-[10px]' : 'text-[11px] sm:text-xs'
                              } ${theme ? theme.titleText : 'text-blue-950'}`}
                            >
                              {session.studentName}
                            </span>
                            {!isVeryCompact && (
                              <span
                                style={{ backgroundColor: theme?.swatch ?? '#1D4ED8' }}
                                className="h-2 w-2 rounded-[2px] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </div>

                          {isCompact && !isVeryCompact && (
                            <div
                              className={`truncate text-[10px] font-medium leading-tight mt-0.5 ${
                                theme ? theme.metaText : 'text-blue-800'
                              }`}
                            >
                              <span className="font-mono tabular-nums">
                                {session.startTime}–{session.endTime}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span>{session.institutionName}</span>
                            </div>
                          )}

                          {!isCompact && (
                            <div
                              className={`truncate text-[11px] font-medium leading-tight mt-0.5 ${
                                theme ? theme.metaText : 'text-blue-800'
                              }`}
                            >
                              {session.institutionName}
                            </div>
                          )}
                        </div>

                        {!isCompact && (
                          <div
                            className={`truncate font-mono text-[10px] font-medium tabular-nums leading-none ${
                              theme ? theme.metaText : 'text-blue-800'
                            } opacity-90`}
                          >
                            {session.startTime}–{session.endTime}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Slide Footer: Institution Color Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              <span className="text-[11px] font-semibold text-slate-500">Lembaga:</span>
              {institutions.map((entry) => (
                <div key={entry.displayName} className="flex items-center gap-1.5 text-xs text-slate-700">
                  <span
                    style={{ backgroundColor: entry.theme.swatch }}
                    className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-medium">{entry.displayName}</span>
                </div>
              ))}
            </div>
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {String(startHour).padStart(2, '0')}:00 – {String(endHour).padStart(2, '0')}:00
            </span>
          </div>
        </div>
      </div>

      {/* Session Detail Modal */}
      {selectedSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setSelectedSession(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {selectedSession.day} · {selectedSession.startTime}–{selectedSession.endTime}
                </p>
                <h3
                  id="session-detail-title"
                  className="mt-1 font-display text-lg font-bold text-slate-900"
                >
                  {selectedSession.studentName}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Tutup detail sesi"
                onClick={() => setSelectedSession(null)}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <dl className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Lembaga</dt>
                <dd className="font-medium text-slate-900">{selectedSession.institutionName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Durasi Sesi</dt>
                <dd className="font-mono tabular-nums text-slate-900">
                  {formatDurationLabel(selectedSession.durationMinutes)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Waktu</dt>
                <dd className="font-mono tabular-nums text-slate-900">
                  {selectedSession.startTime} – {selectedSession.endTime}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Harga per Sesi</dt>
                <dd className="font-mono font-medium tabular-nums text-slate-900">
                  {selectedSession.price !== undefined ? formatRupiah(selectedSession.price) : '—'}
                </dd>
              </div>
              {selectedSession.notes && (
                <div className="border-t border-slate-100 pt-3">
                  <dt className="text-xs font-medium text-slate-500">Catatan</dt>
                  <dd className="mt-1 text-sm text-slate-700">{selectedSession.notes}</dd>
                </div>
              )}
            </dl>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
              {onDeactivateSession && (
                <button
                  type="button"
                  onClick={() => {
                    const targetId = selectedSession.id;
                    setSelectedSession(null);
                    onDeactivateSession(targetId);
                  }}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  Non-Aktifkan (Libur)
                </button>
              )}
              {onEditSession && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedSession;
                    setSelectedSession(null);
                    onEditSession(target);
                  }}
                  className="rounded-lg bg-blue-950 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-900"
                >
                  Kelola / Edit Jadwal
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

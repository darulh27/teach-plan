import { useMemo } from 'react';
import { CalendarPlus, Clock, Layers, PauseCircle } from 'lucide-react';
import { TeachingSession } from '../types/schedule';
import {
  buildInstitutionColorMap,
  computeWeeklyStats,
  formatDurationLabel,
  formatRupiah,
  getActiveSessions,
  normalizeInstitutionKey,
  sortSessionsChronologically,
} from '../utils/scheduleLogic';
import { WeeklyTimetable } from './WeeklyTimetable';

interface DashboardViewProps {
  sessions: TeachingSession[];
  onGoToAdd: () => void;
  onGoToManage: (sessionId?: string) => void;
  onDeactivateSession: (id: string) => void;
}

export function DashboardView({
  sessions,
  onGoToAdd,
  onGoToManage,
  onDeactivateSession,
}: DashboardViewProps) {
  const activeSessions = useMemo(() => getActiveSessions(sessions), [sessions]);
  const stats = useMemo(() => computeWeeklyStats(sessions), [sessions]);
  const sortedActiveSessions = useMemo(
    () => sortSessionsChronologically(activeSessions),
    [activeSessions],
  );
  const institutionMap = useMemo(
    () => buildInstitutionColorMap(activeSessions),
    [activeSessions],
  );

  if (sessions.length === 0) {
    return (
      <section
        aria-label="Dashboard kosong"
        className="mx-auto flex max-w-2xl flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center shadow-xs sm:py-20"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
          <CalendarPlus className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-slate-900 text-balance">
          Belum Ada Jadwal Mengajar
        </h1>
        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-slate-600">
          Susun jadwal les privat mingguanmu dengan rapi. Sistem akan otomatis memeriksa bentrok
          waktu dan menampilkan jadwal dalam tampilan mingguan 16:9.
        </p>
        <button
          type="button"
          onClick={onGoToAdd}
          className="mt-7 inline-flex items-center gap-2 rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Jadwal Pertama</span>
        </button>
      </section>
    );
  }

  if (activeSessions.length === 0) {
    return (
      <section
        aria-label="Semua jadwal non-aktif"
        className="mx-auto flex max-w-2xl flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center shadow-xs sm:py-20"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
          <PauseCircle className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-slate-900 text-balance">
          Semua Jadwal Sedang Non-Aktif
        </h1>
        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-slate-600">
          Kamu memiliki <strong className="font-mono tabular-nums">{stats.inactiveSessions}</strong>{' '}
          jadwal siswa yang sedang berstatus non-aktif (libur). Aktifkan kembali kapan saja melalui{' '}
          <strong>Manage Schedule</strong>.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onGoToManage()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <span>Buka Manage Schedule</span>
          </button>
          <button
            type="button"
            onClick={onGoToAdd}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            <span>Tambah Jadwal Baru</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Title & Summary Metrics Strip */}
      <section aria-label="Ringkasan jadwal mingguan" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
              Dashboard Jadwal Mengajar
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Menampilkan sesi aktif Senin hingga Minggu.
              {stats.inactiveSessions > 0 && (
                <>
                  {' '}
                  <button
                    type="button"
                    onClick={() => onGoToManage()}
                    className="font-medium text-blue-900 underline-offset-2 hover:underline"
                  >
                    {stats.inactiveSessions} sesi non-aktif (libur)
                  </button>{' '}
                  disembunyikan sementara.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Single-elevation 5-column KPI strip with hairline dividers */}
        <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-white lg:grid-cols-5 lg:divide-x lg:divide-slate-200">
          <div className="border-b border-r border-slate-200 p-4 lg:border-b-0 lg:border-r-0 lg:px-5 lg:py-5">
            <p className="text-xs font-medium text-slate-500">Total Sesi / Minggu</p>
            <p
              data-testid="stat-total-sessions"
              className="mt-1.5 font-display text-2xl font-bold tabular-nums text-blue-950"
            >
              {stats.totalSessions}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              sesi aktif
              {stats.inactiveSessions > 0 && (
                <span className="text-slate-400"> · {stats.inactiveSessions} non-aktif</span>
              )}
            </p>
          </div>

          <div className="border-b border-slate-200 p-4 lg:border-b-0 lg:px-5 lg:py-5">
            <p className="text-xs font-medium text-slate-500">Total Jam Mengajar</p>
            <p
              data-testid="stat-total-hours"
              className="mt-1.5 font-display text-2xl font-bold tabular-nums text-blue-950"
            >
              {stats.totalHoursLabel}
            </p>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
              {stats.totalMinutes} menit / minggu
            </p>
          </div>

          <div className="border-b border-r border-slate-200 p-4 lg:border-b-0 lg:border-r-0 lg:px-5 lg:py-5">
            <p className="text-xs font-medium text-slate-500">Siswa Aktif</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
              {stats.uniqueStudents}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">siswa les privat</p>
          </div>

          <div className="border-b border-slate-200 p-4 lg:border-b-0 lg:px-5 lg:py-5">
            <p className="text-xs font-medium text-slate-500">Lembaga / Tempat</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
              {stats.uniqueInstitutions}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">kode warna berbeda</p>
          </div>

          <div className="col-span-2 p-4 lg:col-span-1 lg:px-5 lg:py-5">
            <p className="text-xs font-medium text-slate-500">Pendapatan / Minggu</p>
            <p
              data-testid="stat-weekly-revenue"
              className="mt-1.5 font-display text-xl font-bold tabular-nums text-blue-950 xl:text-2xl"
            >
              {formatRupiah(stats.totalWeeklyRevenue)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">estimasi dari sesi aktif</p>
          </div>
        </div>
      </section>

      {/* Main 16:9 PowerPoint-style Weekly Timetable (active sessions only) */}
      <WeeklyTimetable
        sessions={activeSessions}
        onEditSession={(session) => onGoToManage(session.id)}
        onDeactivateSession={onDeactivateSession}
      />

      {/* Detailed Weekly Agenda List */}
      <section aria-label="Daftar seluruh sesi mingguan" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-blue-900" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Ringkasan Sesi Mengajar Aktif
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onGoToManage()}
            className="text-xs font-semibold text-blue-900 hover:text-blue-700 hover:underline whitespace-nowrap shrink-0"
          >
            Kelola Status / Edit Jadwal
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Hari</th>
                <th className="px-4 py-3">Jam</th>
                <th className="px-4 py-3">Nama Siswa</th>
                <th className="px-4 py-3">Nama Lembaga</th>
                <th className="px-4 py-3 text-right">Durasi</th>
                <th className="px-4 py-3 text-right">Harga</th>
                <th className="px-4 py-3">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedActiveSessions.map((session) => {
                const instTheme = institutionMap.get(
                  normalizeInstitutionKey(session.institutionName),
                )?.theme;
                return (
                  <tr
                    key={session.id}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {session.day}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {session.startTime} – {session.endTime}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {session.studentName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <span className="inline-flex items-center gap-2">
                        <span
                          style={{ backgroundColor: instTheme?.swatch ?? '#1D4ED8' }}
                          className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{session.institutionName}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDurationLabel(session.durationMinutes)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium tabular-nums text-slate-800 whitespace-nowrap">
                      {session.price !== undefined ? formatRupiah(session.price) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 max-w-[220px] truncate">
                      {session.notes ?? '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

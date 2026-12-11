import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ToggleActiveResult } from '../App';
import {
  ConflictCheckResult,
  DAYS_OF_WEEK,
  DayOfWeek,
  DurationPreset,
  TeachingSession,
  ValidationResult,
} from '../types/schedule';
import {
  buildInstitutionColorMap,
  calculateDurationMinutes,
  calculateEndTime,
  detectDurationPreset,
  findScheduleConflict,
  formatDurationLabel,
  formatRupiah,
  normalizeInstitutionKey,
  parsePriceInput,
  sortSessionsChronologically,
  validateSessionInput,
} from '../utils/scheduleLogic';

interface ManageScheduleViewProps {
  sessions: TeachingSession[];
  initialEditSessionId?: string | null;
  onClearInitialEdit?: () => void;
  onUpdateSession: (updated: TeachingSession) => void;
  onDeleteSession: (id: string) => void;
  onToggleActive: (id: string) => ToggleActiveResult;
  onGoToAdd: () => void;
}

export function ManageScheduleView({
  sessions,
  initialEditSessionId,
  onClearInitialEdit,
  onUpdateSession,
  onDeleteSession,
  onToggleActive,
  onGoToAdd,
}: ManageScheduleViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [dayFilter, setDayFilter] = useState<'all' | DayOfWeek>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [toggleConflictAlert, setToggleConflictAlert] = useState<{
    session: TeachingSession;
    conflict: ConflictCheckResult;
  } | null>(null);

  // Edit modal state
  const [editingSession, setEditingSession] = useState<TeachingSession | null>(null);
  const [editStudentName, setEditStudentName] = useState('');
  const [editInstitutionName, setEditInstitutionName] = useState('');
  const [editDay, setEditDay] = useState<DayOfWeek>('Senin');
  const [editStartTime, setEditStartTime] = useState('15:00');
  const [editEndTime, setEditEndTime] = useState('16:30');
  const [editDurationPreset, setEditDurationPreset] = useState<DurationPreset>('90');
  const [editPriceInput, setEditPriceInput] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editErrors, setEditErrors] = useState<ValidationResult['errors']>({});
  const [editConflict, setEditConflict] = useState<ConflictCheckResult | null>(null);

  // Delete confirmation state
  const [deletingSession, setDeletingSession] = useState<TeachingSession | null>(null);

  const institutionMap = useMemo(() => buildInstitutionColorMap(sessions), [sessions]);

  const activeCount = useMemo(() => sessions.filter((s) => s.isActive).length, [sessions]);
  const inactiveCount = sessions.length - activeCount;

  const startEditing = (session: TeachingSession) => {
    setEditingSession(session);
    setEditStudentName(session.studentName);
    setEditInstitutionName(session.institutionName);
    setEditDay(session.day);
    setEditStartTime(session.startTime);
    setEditEndTime(session.endTime);
    setEditDurationPreset(detectDurationPreset(session.durationMinutes));
    setEditPriceInput(session.price !== undefined ? String(session.price) : '');
    setEditNotes(session.notes ?? '');
    setEditIsActive(session.isActive);
    setEditErrors({});
    setEditConflict(null);
  };

  useEffect(() => {
    if (initialEditSessionId) {
      const target = sessions.find((s) => s.id === initialEditSessionId);
      if (target) {
        startEditing(target);
      }
      onClearInitialEdit?.();
    }
  }, [initialEditSessionId, sessions, onClearInitialEdit]);

  const filteredSessions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const sorted = sortSessionsChronologically(sessions);
    return sorted.filter((s) => {
      if (dayFilter !== 'all' && s.day !== dayFilter) {
        return false;
      }
      if (statusFilter === 'active' && !s.isActive) {
        return false;
      }
      if (statusFilter === 'inactive' && s.isActive) {
        return false;
      }
      if (!query) return true;
      return (
        s.studentName.toLowerCase().includes(query) ||
        s.institutionName.toLowerCase().includes(query) ||
        (s.notes?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [sessions, searchQuery, dayFilter, statusFilter]);

  const handleToggleRow = (session: TeachingSession) => {
    setToggleConflictAlert(null);
    const result = onToggleActive(session.id);
    if (!result.ok && result.conflict) {
      setStatusNotice(null);
      setToggleConflictAlert({ session, conflict: result.conflict });
      return;
    }
    if (result.ok) {
      setStatusNotice(
        result.nextIsActive
          ? `Status ${session.studentName} (${session.day} ${session.startTime}) diubah menjadi Aktif.`
          : `Status ${session.studentName} (${session.day} ${session.startTime}) diubah menjadi Non-Aktif (Libur).`,
      );
    }
  };

  const handleEditDurationSelect = (preset: DurationPreset) => {
    setEditDurationPreset(preset);
    setEditConflict(null);
    if (preset !== 'custom') {
      setEditEndTime(calculateEndTime(editStartTime, Number(preset)));
    }
  };

  const handleEditStartChange = (newStart: string) => {
    setEditStartTime(newStart);
    setEditConflict(null);
    if (editDurationPreset !== 'custom') {
      setEditEndTime(calculateEndTime(newStart, Number(editDurationPreset)));
    }
  };

  const handleEditEndChange = (newEnd: string) => {
    setEditEndTime(newEnd);
    setEditConflict(null);
    const diff = calculateDurationMinutes(editStartTime, newEnd);
    setEditDurationPreset(diff > 0 ? detectDurationPreset(diff) : 'custom');
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingSession) return;

    const trimmedEditPrice = editPriceInput.trim();
    const parsedEditPrice =
      trimmedEditPrice === '' ? undefined : (parsePriceInput(trimmedEditPrice) ?? NaN);

    const draft = {
      studentName: editStudentName,
      institutionName: editInstitutionName,
      day: editDay,
      startTime: editStartTime,
      endTime: editEndTime,
      price: parsedEditPrice,
      notes: editNotes,
    };

    const validation = validateSessionInput(draft);
    if (!validation.valid) {
      setEditErrors(validation.errors);
      return;
    }
    setEditErrors({});

    if (editIsActive) {
      const conflict = findScheduleConflict(
        { day: editDay, startTime: editStartTime, endTime: editEndTime },
        sessions,
        editingSession.id,
      );

      if (conflict.hasConflict) {
        setEditConflict(conflict);
        return;
      }
    }

    const updated: TeachingSession = {
      ...editingSession,
      studentName: editStudentName.trim(),
      institutionName: editInstitutionName.trim(),
      day: editDay,
      startTime: editStartTime,
      endTime: editEndTime,
      durationMinutes: calculateDurationMinutes(editStartTime, editEndTime),
      price:
        typeof parsedEditPrice === 'number' && Number.isFinite(parsedEditPrice) && parsedEditPrice >= 0
          ? Math.round(parsedEditPrice)
          : undefined,
      notes: editNotes.trim() ? editNotes.trim() : undefined,
      isActive: editIsActive,
    };

    onUpdateSession(updated);
    setEditingSession(null);
    setToggleConflictAlert(null);
    setStatusNotice(
      `Perubahan jadwal untuk ${updated.studentName} (${updated.day} ${updated.startTime}–${updated.endTime}) berhasil disimpan.`,
    );
  };

  const confirmDelete = () => {
    if (!deletingSession) return;
    const removedName = deletingSession.studentName;
    onDeleteSession(deletingSession.id);
    setDeletingSession(null);
    setToggleConflictAlert(null);
    setStatusNotice(`Jadwal mengajar dengan ${removedName} berhasil dihapus.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
            Manage Schedule
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Atur status siswa (Aktif / Non-Aktif saat libur), edit waktu, atau hapus jadwal.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:text-sm"
        >
          <Plus className="h-4 w-4 text-blue-900" aria-hidden="true" />
          <span>Tambah Jadwal Baru</span>
        </button>
      </div>

      {/* Conflict Alert when attempting to re-activate an overlapping session */}
      {toggleConflictAlert && toggleConflictAlert.conflict.conflictingSession && (
        <div
          role="alert"
          data-testid="toggle-conflict-alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-red-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-red-600 shrink-0" aria-hidden="true" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-red-900">
                Tidak dapat mengaktifkan {toggleConflictAlert.session.studentName}:{' '}
                {toggleConflictAlert.conflict.message}
              </p>
              <p className="text-xs text-red-800">
                Bentrok dengan jadwal aktif{' '}
                <strong>{toggleConflictAlert.conflict.conflictingSession.studentName}</strong> (
                {toggleConflictAlert.conflict.conflictingSession.day},{' '}
                {toggleConflictAlert.conflict.conflictingSession.startTime}–
                {toggleConflictAlert.conflict.conflictingSession.endTime}). Edit jam salah satu sesi
                terlebih dahulu sebelum mengaktifkan kembali.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup peringatan bentrok"
            onClick={() => setToggleConflictAlert(null)}
            className="rounded p-1 text-red-700 hover:bg-red-100 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {statusNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setStatusNotice(null)}
            className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {sessions.length === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="font-display text-lg font-bold text-slate-900">
            Belum ada jadwal yang tersimpan
          </p>
          <p className="mt-1.5 text-sm text-slate-600">
            Tambahkan jadwal mengajar pertamamu agar dapat dikelola di halaman ini.
          </p>
          <button
            type="button"
            onClick={onGoToAdd}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Jadwal Pertama</span>
          </button>
        </section>
      ) : (
        <section className="space-y-4">
          {/* Search, Status Filter, and Day Filter Bar */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari nama siswa atau lembaga"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari siswa, lembaga, atau catatan..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Status segmented filter */}
              <div
                role="group"
                aria-label="Filter status siswa"
                className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
              >
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === 'all'
                      ? 'bg-white text-blue-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua ({sessions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('active')}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === 'active'
                      ? 'bg-white text-blue-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Aktif ({activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('inactive')}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === 'inactive'
                      ? 'bg-white text-blue-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Non-Aktif ({inactiveCount})
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="day-filter" className="text-xs font-semibold text-slate-600">
                  Hari:
                </label>
                <select
                  id="day-filter"
                  value={dayFilter}
                  onChange={(e) => setDayFilter(e.target.value as 'all' | DayOfWeek)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-700 focus:outline-none"
                >
                  <option value="all">Semua Hari</option>
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Schedules Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            {filteredSessions.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                Tidak ada jadwal yang cocok dengan filter pencarian.
              </div>
            ) : (
              <table className="w-full min-w-[880px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Hari</th>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Nama Siswa</th>
                    <th className="px-4 py-3">Nama Lembaga</th>
                    <th className="px-4 py-3 text-right">Harga</th>
                    <th className="px-4 py-3">Catatan</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSessions.map((session) => {
                    const instTheme = institutionMap.get(
                      normalizeInstitutionKey(session.institutionName),
                    )?.theme;
                    const isInactive = !session.isActive;
                    return (
                      <tr
                        key={session.id}
                        className={`transition-colors ${
                          isInactive ? 'bg-slate-50/60 hover:bg-slate-100/60' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="inline-flex items-center gap-2.5">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={session.isActive}
                              aria-label={`Status aktif ${session.studentName} ${session.day} ${session.startTime}`}
                              onClick={() => handleToggleRow(session)}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                                session.isActive
                                  ? 'border-blue-900 bg-blue-900'
                                  : 'border-slate-300 bg-slate-200'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform duration-100 ${
                                  session.isActive ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                            <span
                              className={`text-xs font-semibold ${
                                session.isActive ? 'text-blue-950' : 'text-slate-500'
                              }`}
                            >
                              {session.isActive ? 'Aktif' : 'Non-Aktif'}
                            </span>
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3.5 font-semibold whitespace-nowrap ${
                            isInactive ? 'text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {session.day}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div
                            className={`flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums ${
                              isInactive ? 'text-slate-400 line-through' : 'text-slate-800'
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            <span>
                              {session.startTime} – {session.endTime}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] tabular-nums text-slate-500">
                            {formatDurationLabel(session.durationMinutes)}
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3.5 font-semibold ${
                            isInactive ? 'text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {session.studentName}
                        </td>
                        <td
                          className={`px-4 py-3.5 ${
                            isInactive ? 'text-slate-500' : 'text-slate-700'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <span
                              style={{
                                backgroundColor: instTheme?.swatch ?? '#1D4ED8',
                                opacity: isInactive ? 0.45 : 1,
                              }}
                              className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                              aria-hidden="true"
                            />
                            <span>{session.institutionName}</span>
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                            isInactive ? 'text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {session.price !== undefined ? formatRupiah(session.price) : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 max-w-[180px] truncate">
                          {session.notes ?? '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditing(session)}
                              aria-label={`Edit jadwal ${session.studentName} ${session.day} ${session.startTime}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-900"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingSession(session)}
                              aria-label={`Hapus jadwal ${session.studentName} ${session.day} ${session.startTime}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:border-red-300 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* Edit Schedule Modal */}
      {editingSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <h2 id="edit-dialog-title" className="font-display text-lg font-bold text-slate-900">
                Edit Jadwal Mengajar
              </h2>
              <button
                type="button"
                aria-label="Tutup modal edit"
                onClick={() => setEditingSession(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} noValidate className="mt-4 space-y-4">
              {editConflict?.hasConflict && editConflict.conflictingSession && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-300 bg-red-50 p-3.5 text-xs text-red-900"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
                    <div className="space-y-1">
                      <p className="font-semibold">{editConflict.message}</p>
                      <p className="text-red-800">
                        Bentrok dengan: {editConflict.conflictingSession.studentName} (
                        {editConflict.conflictingSession.institutionName}) ·{' '}
                        {editConflict.conflictingSession.day}{' '}
                        {editConflict.conflictingSession.startTime}–
                        {editConflict.conflictingSession.endTime}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Status Toggle inside Edit Modal */}
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-semibold text-slate-800">Status Siswa</p>
                  <p className="text-[11px] text-slate-500">
                    Matikan jika siswa sedang libur sementara
                  </p>
                </div>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={editIsActive}
                    aria-label="Status aktif siswa di form edit"
                    onClick={() => {
                      setEditIsActive((prev) => !prev);
                      setEditConflict(null);
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-100 ${
                      editIsActive
                        ? 'border-blue-900 bg-blue-900'
                        : 'border-slate-300 bg-slate-200'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform duration-100 ${
                        editIsActive ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <span className="text-xs font-semibold text-slate-700 w-16">
                    {editIsActive ? 'Aktif' : 'Non-Aktif'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-student" className="block text-xs font-semibold text-slate-700">
                    Nama Siswa
                  </label>
                  <input
                    id="edit-student"
                    type="text"
                    value={editStudentName}
                    onChange={(e) => setEditStudentName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                  {editErrors.studentName && (
                    <p className="mt-1 text-xs text-red-600">{editErrors.studentName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="edit-institution" className="block text-xs font-semibold text-slate-700">
                    Nama Lembaga
                  </label>
                  <input
                    id="edit-institution"
                    type="text"
                    value={editInstitutionName}
                    onChange={(e) => setEditInstitutionName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                  {editErrors.institutionName && (
                    <p className="mt-1 text-xs text-red-600">{editErrors.institutionName}</p>
                  )}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700">Durasi Sesi</span>
                <div className="mt-1 grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
                  {(['60', '90', '120', 'custom'] as DurationPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleEditDurationSelect(preset)}
                      className={`rounded-md py-1.5 text-xs font-semibold ${
                        editDurationPreset === preset
                          ? 'bg-white text-blue-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {preset === '60'
                        ? '1 jam'
                        : preset === '90'
                          ? '1,5 jam'
                          : preset === '120'
                            ? '2 jam'
                            : 'Custom'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="edit-day" className="block text-xs font-semibold text-slate-700">
                    Hari
                  </label>
                  <select
                    id="edit-day"
                    value={editDay}
                    onChange={(e) => {
                      setEditDay(e.target.value as DayOfWeek);
                      setEditConflict(null);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="edit-start" className="block text-xs font-semibold text-slate-700">
                    Jam Mulai
                  </label>
                  <input
                    id="edit-start"
                    type="time"
                    value={editStartTime}
                    onChange={(e) => handleEditStartChange(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="edit-end" className="block text-xs font-semibold text-slate-700">
                    Jam Selesai
                  </label>
                  <input
                    id="edit-end"
                    type="time"
                    value={editEndTime}
                    onChange={(e) => handleEditEndChange(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                  {editErrors.endTime && (
                    <p className="mt-1 text-xs text-red-600">{editErrors.endTime}</p>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="edit-price" className="block text-xs font-semibold text-slate-700">
                    Harga per Sesi (opsional)
                  </label>
                  {(() => {
                    const preview = editPriceInput.trim() ? parsePriceInput(editPriceInput) : undefined;
                    return preview !== undefined && preview >= 0 ? (
                      <span className="font-mono text-xs font-medium tabular-nums text-blue-900">
                        {formatRupiah(preview)}
                      </span>
                    ) : null;
                  })()}
                </div>
                <div className="relative mt-1">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-medium text-slate-400"
                  >
                    Rp
                  </span>
                  <input
                    id="edit-price"
                    type="text"
                    inputMode="numeric"
                    value={editPriceInput}
                    onChange={(e) => {
                      setEditPriceInput(e.target.value);
                      setEditErrors((prev) => ({ ...prev, price: undefined }));
                    }}
                    placeholder="Contoh: 150000"
                    className={`w-full rounded-lg border py-2 pl-9 pr-3 font-mono text-sm tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none ${
                      editErrors.price
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-blue-700'
                    }`}
                  />
                </div>
                {editErrors.price && (
                  <p className="mt-1 text-xs text-red-600">{editErrors.price}</p>
                )}
              </div>

              <div>
                <label htmlFor="edit-notes" className="block text-xs font-semibold text-slate-700">
                  Catatan (opsional)
                </label>
                <textarea
                  id="edit-notes"
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingSession(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-950 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-900"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 id="delete-dialog-title" className="font-display text-base font-bold text-slate-900">
              Hapus Jadwal Mengajar?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Jadwal bersama <strong>{deletingSession.studentName}</strong> ({deletingSession.day},{' '}
              {deletingSession.startTime}–{deletingSession.endTime}) akan dihapus secara permanen.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingSession(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Ya, Hapus Jadwal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

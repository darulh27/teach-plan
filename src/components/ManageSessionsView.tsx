import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import giraffeMascot from '../assets/images/mascot_giraffe_routine_1797755735391.jpg';
import penguinMascot from '../assets/images/mascot_penguin_study_1797755733067.jpg';
import type { OccurrenceActionResult, ToggleActiveResult, ToggleRecurringResult } from '../App';
import {
  CalendarSession,
  ConflictCheckResult,
  DAYS_OF_WEEK,
  DAY_SHORT_ID,
  DayOfWeek,
  DurationPreset,
  InstitutionProfile,
  MaterializedOccurrence,
  SessionType,
  ValidationResult,
} from '../types/schedule';
import {
  buildOccurrenceForDate,
  calculateDurationMinutes,
  calculateEndTime,
  checkOccurrenceDateConflict,
  detectDurationPreset,
  findCalendarConflict,
  formatDisplayDate,
  formatDurationLabel,
  formatRecurrenceSummary,
  formatRupiah,
  getDayOfWeekFromDate,
  isValidDateString,
  isValidTimeString,
  normalizeInstitutionKey,
  parsePriceInput,
  resolveInstitutionColors,
  toLocalDateString,
  toLocalTimeString,
  validateSessionInput,
} from '../utils/scheduleLogic';
import { ConflictModal } from './ConflictModal';

type ManageStatusFilter = 'all' | 'active' | 'paused' | 'completed';

interface ManageSessionsViewProps {
  sessions: CalendarSession[];
  institutions: InstitutionProfile[];
  initialEditSessionId?: string | null;
  onClearInitialEdit?: () => void;
  onUpdateSession: (updated: CalendarSession) => void;
  onDeleteSession: (id: string) => void;
  onToggleActive: (id: string) => ToggleActiveResult;
  onToggleRecurring: (id: string) => ToggleRecurringResult;
  onAddExtraDate: (
    sessionId: string,
    extra: { date: string; startTime: string; endTime: string; notes?: string },
  ) => OccurrenceActionResult;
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
  onRestoreSingleOccurrence: (sessionId: string, date: string) => OccurrenceActionResult;
  onDeleteSingleOccurrence: (sessionId: string, date: string) => void;
  onGoToAdd: () => void;
}

export function ManageSessionsView({
  sessions,
  institutions,
  initialEditSessionId,
  onClearInitialEdit,
  onUpdateSession,
  onDeleteSession,
  onToggleActive,
  onToggleRecurring,
  onAddExtraDate,
  onUpdateOrMoveSingleOccurrence,
  onCancelSingleOccurrence,
  onRestoreSingleOccurrence,
  onDeleteSingleOccurrence,
  onGoToAdd,
}: ManageSessionsViewProps) {
  const todayDate = useMemo(() => toLocalDateString(), []);
  const nowTime = useMemo(() => toLocalTimeString(), []);

  const [searchQuery, setSearchQuery] = useState('');
  const [institutionFilter, setInstitutionFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | SessionType>('all');
  const [statusFilter, setStatusFilter] = useState<ManageStatusFilter>('all');

  // Inline occurrence edit/move state (used inside Edit Modal custom dates)
  const [editingOccKey, setEditingOccKey] = useState<string | null>(null);
  const [occEditDate, setOccEditDate] = useState<string>('');
  const [occEditStart, setOccEditStart] = useState<string>('');
  const [occEditEnd, setOccEditEnd] = useState<string>('');
  const [occEditNotes, setOccEditNotes] = useState<string>('');
  const [occEditError, setOccEditError] = useState<string | null>(null);

  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [actionAlert, setActionAlert] = useState<{ title: string; message: string } | null>(null);
  const [toggleConflictAlert, setToggleConflictAlert] = useState<{
    session: CalendarSession;
    conflict: ConflictCheckResult;
  } | null>(null);

  // Full Edit Modal state (tracks session ID so live occurrence adjustments reflect immediately)
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const editingSession = useMemo(
    () => (editingSessionId ? sessions.find((s) => s.id === editingSessionId) ?? null : null),
    [sessions, editingSessionId],
  );

  const [editStudentName, setEditStudentName] = useState('');
  const [editInstitutionName, setEditInstitutionName] = useState('');
  const [editSessionType, setEditSessionType] = useState<SessionType>('one-time');
  const [editDate, setEditDate] = useState('');
  const [editStartTime, setEditStartTime] = useState('15:00');
  const [editEndTime, setEditEndTime] = useState('16:30');
  const [editDurationPreset, setEditDurationPreset] = useState<DurationPreset>('90');
  const [editDaysOfWeek, setEditDaysOfWeek] = useState<DayOfWeek[]>(['Senin']);
  const [editIntervalWeeks, setEditIntervalWeeks] = useState<number>(1);
  const [editHasEndDate, setEditHasEndDate] = useState<boolean>(false);
  const [editEndDate, setEditEndDate] = useState<string>('');
  const [editPriceInput, setEditPriceInput] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editErrors, setEditErrors] = useState<ValidationResult['errors']>({});
  const [editConflict, setEditConflict] = useState<ConflictCheckResult | null>(null);

  // Inside Edit Form -> Custom extra date picker
  const [modalExtraOpen, setModalExtraOpen] = useState(false);
  const [modalExtraDate, setModalExtraDate] = useState(todayDate);
  const [modalExtraStart, setModalExtraStart] = useState('13:00');
  const [modalExtraEnd, setModalExtraEnd] = useState('14:00');
  const [modalAdjError, setModalAdjError] = useState<string | null>(null);
  const [modalAdjSuccess, setModalAdjSuccess] = useState<string | null>(null);

  // Draft extra dates added inside Edit modal when converting recurring -> non-recurring before saving
  const [pendingDraftExtras, setPendingDraftExtras] = useState<
    Array<{ date: string; startTime: string; endTime: string; durationMinutes: number }>
  >([]);

  // Delete confirmation state
  const [deletingSession, setDeletingSession] = useState<CalendarSession | null>(null);

  const startEditing = (session: CalendarSession) => {
    setEditingSessionId(session.id);
    setEditStudentName(session.studentName);
    setEditInstitutionName(session.institutionName);
    setEditSessionType(session.sessionType);
    setEditDate(session.date);
    setEditStartTime(session.startTime);
    setEditEndTime(session.endTime);
    setEditDurationPreset(detectDurationPreset(session.durationMinutes));
    setEditDaysOfWeek(
      session.daysOfWeek.length > 0 ? session.daysOfWeek : [getDayOfWeekFromDate(session.date)],
    );
    setEditIntervalWeeks(session.intervalWeeks || 1);
    setEditHasEndDate(Boolean(session.endDate));
    setEditEndDate(session.endDate ?? '');
    setEditPriceInput(session.price !== undefined ? String(session.price) : '');
    setEditNotes(session.notes ?? '');
    setEditIsActive(session.isActive);
    setEditErrors({});
    setEditConflict(null);
    setModalExtraOpen(false);
    setModalExtraDate(todayDate);
    setModalExtraStart(session.startTime);
    setModalExtraEnd(session.endTime);
    setModalAdjError(null);
    setModalAdjSuccess(null);
    setPendingDraftExtras([]);
    setEditingOccKey(null);
    setOccEditError(null);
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

  const classifySessionStatus = (s: CalendarSession): 'active' | 'paused' | 'completed' => {
    if (!s.isActive || s.isCancelled) return 'paused';
    if (s.sessionType === 'one-time') {
      const primaryDone = s.date < todayDate || (s.date === todayDate && s.endTime <= nowTime);
      const hasUpcomingExtra = (s.extraDates ?? []).some(
        (e) =>
          !e.cancelled &&
          (e.date > todayDate || (e.date === todayDate && e.endTime > nowTime)),
      );
      return primaryDone && !hasUpcomingExtra ? 'completed' : 'active';
    }
    if (s.endDate && s.endDate < todayDate) {
      return 'completed';
    }
    return 'active';
  };

  const filteredSessions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...sessions]
      .sort((a, b) => {
        if (a.sessionType !== b.sessionType) {
          return a.sessionType === 'recurring' ? -1 : 1;
        }
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.startTime.localeCompare(b.startTime);
      })
      .filter((s) => {
        if (
          institutionFilter !== 'all' &&
          normalizeInstitutionKey(s.institutionName) !== institutionFilter
        ) {
          return false;
        }
        if (typeFilter !== 'all' && s.sessionType !== typeFilter) {
          return false;
        }
        if (statusFilter !== 'all') {
          const status = classifySessionStatus(s);
          if (status !== statusFilter) return false;
        }
        if (!query) return true;
        return (
          s.studentName.toLowerCase().includes(query) ||
          s.institutionName.toLowerCase().includes(query) ||
          (s.notes?.toLowerCase().includes(query) ?? false)
        );
      });
  }, [sessions, searchQuery, institutionFilter, typeFilter, statusFilter, todayDate, nowTime]);

  const handleToggleRow = (session: CalendarSession) => {
    setToggleConflictAlert(null);
    setActionAlert(null);
    const result = onToggleActive(session.id);
    if (!result.ok && result.conflict) {
      setStatusNotice(null);
      setToggleConflictAlert({ session, conflict: result.conflict });
      return;
    }
    if (result.ok) {
      setStatusNotice(
        result.nextIsActive
          ? `${session.studentName} masuk (sesi aktif di kalender).`
          : `${session.studentName} libur (tidak tampil di kalender).`,
      );
    }
  };

  const handleToggleRecurringRow = (session: CalendarSession) => {
    setToggleConflictAlert(null);
    setActionAlert(null);
    const result = onToggleRecurring(session.id);
    if (!result.ok && result.conflict) {
      setStatusNotice(null);
      setToggleConflictAlert({ session, conflict: result.conflict });
      return;
    }
    if (result.ok) {
      setStatusNotice(
        result.nextSessionType === 'recurring'
          ? `Status ${session.studentName} diubah menjadi Sesi Rutin.`
          : `Status ${session.studentName} dinonaktifkan dari Sesi Rutin.`,
      );
    }
  };

  const openInlineOccEditor = (occ: MaterializedOccurrence) => {
    setEditingOccKey(occ.occurrenceKey);
    setOccEditDate(occ.date);
    setOccEditStart(occ.startTime);
    setOccEditEnd(occ.endTime);
    setOccEditNotes(occ.notes ?? '');
    setOccEditError(null);
  };

  const handleSaveInlineOcc = (sessionId: string, occ: MaterializedOccurrence) => {
    setOccEditError(null);
    const res = onUpdateOrMoveSingleOccurrence(sessionId, occ.date, {
      date: occEditDate,
      startTime: occEditStart,
      endTime: occEditEnd,
      notes: occEditNotes.trim() || undefined,
    });
    if (!res.ok) {
      setOccEditError(`${res.errorTitle ?? 'Gagal'}: ${res.errorMessage ?? ''}`.trim());
      return;
    }
    setEditingOccKey(null);
    const msg =
      occEditDate !== occ.date
        ? `Pertemuan dipindah dari ${formatDisplayDate(occ.date)} ke ${formatDisplayDate(occEditDate)} (${occEditStart}–${occEditEnd}).`
        : `Pertemuan ${formatDisplayDate(occ.date)} diperbarui menjadi ${occEditStart}–${occEditEnd}.`;
    setStatusNotice(msg);
  };

  const handleRestoreOcc = (sessionId: string, date: string) => {
    setActionAlert(null);
    const res = onRestoreSingleOccurrence(sessionId, date);
    if (!res.ok) {
      const title = res.errorTitle ?? 'Tidak dapat memulihkan';
      const message = res.errorMessage ?? '';
      setActionAlert({ title, message });
      return;
    }
    setStatusNotice(`Pertemuan ${formatDisplayDate(date)} berhasil dipulihkan.`);
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingSession) return;

    const trimmedPrice = editPriceInput.trim();
    const parsedPrice = trimmedPrice === '' ? undefined : (parsePriceInput(trimmedPrice) ?? NaN);

    const draft = {
      studentName: editStudentName,
      institutionName: editInstitutionName,
      sessionType: editSessionType,
      date: editDate,
      startTime: editStartTime,
      endTime: editEndTime,
      daysOfWeek: editDaysOfWeek,
      intervalWeeks: editIntervalWeeks,
      hasEndDate: editHasEndDate,
      endDate: editHasEndDate ? editEndDate : undefined,
      price: parsedPrice,
      notes: editNotes,
    };

    const validation = validateSessionInput(draft);
    if (!validation.valid) {
      setEditErrors(validation.errors);
      return;
    }
    setEditErrors({});

    const mergedExtraDates = (() => {
      const base = [...(editingSession.extraDates ?? [])];
      if (editSessionType === 'one-time' && pendingDraftExtras.length > 0) {
        for (const item of pendingDraftExtras) {
          if (item.date === editDate) continue;
          const withoutDup = base.filter((b) => b.date !== item.date);
          withoutDup.push({
            date: item.date,
            startTime: item.startTime,
            endTime: item.endTime,
            durationMinutes: item.durationMinutes,
            kind: 'extra',
            cancelled: false,
          });
          base.splice(0, base.length, ...withoutDup);
        }
      }
      const cleaned = base.filter((e) => e.date !== editDate);
      return cleaned.length > 0 ? cleaned.sort((a, b) => a.date.localeCompare(b.date)) : undefined;
    })();

    const updated: CalendarSession = {
      ...editingSession,
      studentName: editStudentName.trim(),
      institutionName: editInstitutionName.trim(),
      sessionType: editSessionType,
      date: editDate,
      startTime: editStartTime,
      endTime: editEndTime,
      durationMinutes: calculateDurationMinutes(editStartTime, editEndTime),
      daysOfWeek:
        editSessionType === 'recurring'
          ? editDaysOfWeek
          : [getDayOfWeekFromDate(editDate)],
      intervalWeeks: editSessionType === 'recurring' ? Math.max(1, editIntervalWeeks) : 1,
      endDate: editSessionType === 'recurring' && editHasEndDate && editEndDate ? editEndDate : undefined,
      extraDates: mergedExtraDates,
      price:
        typeof parsedPrice === 'number' && Number.isFinite(parsedPrice) && parsedPrice >= 0
          ? Math.round(parsedPrice)
          : undefined,
      notes: editNotes.trim() ? editNotes.trim() : undefined,
      isActive: editIsActive,
    };

    if (editIsActive && !updated.isCancelled) {
      const conflict = findCalendarConflict(updated, sessions, {
        excludeSessionId: editingSession.id,
      });
      if (conflict.hasConflict) {
        setEditConflict(conflict);
        return;
      }
    }

    onUpdateSession(updated);
    setEditingSessionId(null);
    setToggleConflictAlert(null);
    setStatusNotice(`Jadwal ${updated.studentName} diperbarui.`);
  };

  const renderOccurrenceRow = (session: CalendarSession, occ: MaterializedOccurrence) => {
    const isEditingThis = editingOccKey === occ.occurrenceKey;
    const isExtra = occ.occurrenceKind === 'extra';
    const isMoved = occ.occurrenceKind === 'moved';

    return (
      <div
        key={occ.occurrenceKey}
        data-testid={`occurrence-item-${occ.date}`}
        className={`rounded-xl border p-3 transition-colors ${
          occ.isCancelled
            ? 'border-[#F5B0BC] bg-[#FFF0F3]/70'
            : isExtra || isMoved
              ? 'border-[#7BCBFF] bg-[#EBF7FF]/80'
              : 'border-[#DCE8F5] bg-[#FFFFFF]'
        }`}
      >
        {!isEditingThis ? (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-sm font-bold tabular-nums ${
                    occ.isCancelled ? 'line-through text-[#C9364C]' : 'text-[#233044]'
                  }`}
                >
                  {formatDisplayDate(occ.date)}
                </span>

                {occ.isCancelled ? (
                  <span className="rounded bg-[#C9364C] px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    Dibatalkan
                  </span>
                ) : isExtra ? (
                  <span className="rounded border border-[#7BCBFF] bg-[#E6F5FF] px-1.5 py-0.5 text-[11px] font-bold text-[#0F5C96]">
                    Tanggal Tambahan
                  </span>
                ) : isMoved ? (
                  <span className="rounded border border-[#7BCBFF] bg-[#E6F5FF] px-1.5 py-0.5 text-[11px] font-bold text-[#0F5C96]">
                    Dipindah
                  </span>
                ) : (
                  <span className="rounded bg-[#E0ECE5] border border-[#315C46]/40 px-1.5 py-0.5 text-[11px] font-semibold text-[#1F4230]">
                    Reguler
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#64748B] tabular-nums">
                <span
                  className={`font-semibold ${
                    occ.isCancelled ? 'line-through text-[#229EF2]' : 'text-[#233044]'
                  }`}
                >
                  {occ.startTime} – {occ.endTime} ({formatDurationLabel(occ.durationMinutes)})
                </span>
                {occ.movedFromDate && (
                  <span className="font-medium text-[#0F5C96]">
                    Dari {formatDisplayDate(occ.movedFromDate)}
                  </span>
                )}
                {occ.notes && occ.notes !== session.notes && (
                  <span className="text-[#64748B]">· {occ.notes}</span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {occ.isCancelled ? (
                <button
                  type="button"
                  onClick={() => handleRestoreOcc(session.id, occ.date)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#315C46] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#264836]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pulihkan</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => openInlineOccEditor(occ)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F5] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#233044] hover:border-[#229EF2] hover:text-[#229EF2]"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    <span>Edit / Pindah</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCancelSingleOccurrence(session.id, occ.date);
                      setStatusNotice(`Pertemuan ${formatDisplayDate(occ.date)} dibatalkan.`);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#38B2FA] bg-[#E6F5FF] px-2.5 py-1.5 text-xs font-semibold text-[#229EF2] hover:bg-[#CFE5FD]"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>Batalkan</span>
                  </button>
                </>
              )}
              {(isExtra || isMoved) && (
                <button
                  type="button"
                  aria-label={`Hapus permanen tanggal ${formatDisplayDate(occ.date)}`}
                  onClick={() => {
                    onDeleteSingleOccurrence(session.id, occ.date);
                    setStatusNotice(`Tanggal ${formatDisplayDate(occ.date)} dihapus.`);
                  }}
                  className="rounded-lg border border-[#DCE8F5] p-1.5 text-[#64748B] hover:border-[#229EF2] hover:text-[#229EF2]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#229EF2]">
                Edit / Pindah Pertemuan ({formatDisplayDate(occ.date)})
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingOccKey(null);
                  setOccEditError(null);
                }}
                className="text-xs font-semibold text-[#64748B] hover:text-[#233044]"
              >
                Tutup
              </button>
            </div>

            {occEditError && (
              <div
                role="alert"
                className="rounded-lg border border-[#38B2FA] bg-[#E6F5FF] px-3 py-2 text-xs font-medium text-[#124385]"
              >
                {occEditError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              <div>
                <label className="block text-[11px] font-medium text-[#233044]">Tanggal Baru</label>
                <input
                  type="date"
                  value={occEditDate}
                  onChange={(e) => {
                    setOccEditDate(e.target.value);
                    setOccEditError(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#233044]">Jam Mulai</label>
                <input
                  type="time"
                  value={occEditStart}
                  onChange={(e) => {
                    const dur = calculateDurationMinutes(occEditStart, occEditEnd);
                    setOccEditStart(e.target.value);
                    if (dur >= 15) setOccEditEnd(calculateEndTime(e.target.value, dur));
                    setOccEditError(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#233044]">Jam Selesai</label>
                <input
                  type="time"
                  value={occEditEnd}
                  onChange={(e) => {
                    setOccEditEnd(e.target.value);
                    setOccEditError(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#233044]">Catatan</label>
                <input
                  type="text"
                  value={occEditNotes}
                  onChange={(e) => setOccEditNotes(e.target.value)}
                  placeholder="Opsional"
                  className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-2.5 py-1.5 text-xs text-[#233044] focus:border-[#229EF2] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingOccKey(null);
                  setOccEditError(null);
                }}
                className="rounded-lg border border-[#DCE8F5] bg-white px-3 py-1.5 text-xs font-semibold text-[#233044]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleSaveInlineOcc(session.id, occ)}
                className="rounded-lg bg-[#229EF2] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1486D6]"
              >
                {occEditDate !== occ.date ? 'Pindahkan Tanggal Ini' : 'Simpan Pertemuan'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#233044] sm:text-4xl text-balance">
          Kelola Jadwal
        </h1>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#315C46] bg-[#E0ECE5] px-4 py-3 text-sm text-[#1F4230]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-semibold">{statusNotice}</span>
          </div>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setStatusNotice(null)}
            className="rounded p-1 hover:bg-[#cde0d4]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {sessions.length === 0 ? (
        <section className="om-card rounded-3xl px-6 py-14 text-center">
          <p className="text-2xl font-bold text-[#233044]">Belum Ada Jadwal Tersimpan</p>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Tambahkan sesi mengajar satu kali atau rutin pertama Anda untuk dikelola di sini.
          </p>
          <button
            type="button"
            onClick={onGoToAdd}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#229EF2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1486D6]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Sesi Pertama</span>
          </button>
        </section>
      ) : (
        <section className="space-y-4">
          {/* Search & Direct Button Filters (NO dropdowns) */}
          <div className="space-y-3 om-card-soft rounded-3xl p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Cari berdasarkan nama siswa"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari siswa, lembaga, atau kategori/catatan..."
                  className="w-full rounded-lg border border-[#DCE8F5] bg-white py-2 pl-9 pr-3.5 text-sm text-[#233044] placeholder:text-[#64748B] focus:border-[#229EF2] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Type segmented filter */}
                <div
                  role="group"
                  aria-label="Filter berdasarkan jenis sesi"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F5] bg-[#F2F7FC] p-1"
                >
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: 'recurring', label: 'Sesi Rutin' },
                      { id: 'one-time', label: 'Sesi Sekali' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTypeFilter(t.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        typeFilter === t.id
                          ? 'bg-[#229EF2] text-white'
                          : 'text-[#64748B] hover:text-[#233044]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Status segmented filter (replaces dropdown) */}
                <div
                  role="group"
                  aria-label="Filter berdasarkan status"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F5] bg-[#F2F7FC] p-1"
                >
                  {(
                    [
                      { id: 'all', label: 'Semua Status' },
                      { id: 'active', label: 'Aktif' },
                      { id: 'paused', label: 'Dijeda' },
                      { id: 'completed', label: 'Selesai' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStatusFilter(st.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        statusFilter === st.id
                          ? 'bg-[#315C46] text-white'
                          : 'text-[#64748B] hover:text-[#233044]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Institution Direct Button Chips (replaces dropdown) */}
            {institutions.length > 0 && (
              <div
                role="group"
                aria-label="Filter berdasarkan lembaga"
                className="flex flex-wrap items-center gap-1.5 border-t border-[#DCE8F5]/60 pt-3"
              >
                <span className="mr-1 text-xs font-medium text-[#64748B]">Lembaga:</span>
                <button
                  type="button"
                  onClick={() => setInstitutionFilter('all')}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    institutionFilter === 'all'
                      ? 'border-[#229EF2] bg-[#229EF2] text-white'
                      : 'border-[#DCE8F5] bg-white text-[#233044] hover:border-[#229EF2]'
                  }`}
                >
                  Semua Lembaga
                </button>
                {institutions.map((inst) => {
                  const colors = resolveInstitutionColors(inst.name, institutions);
                  const active = institutionFilter === inst.key;
                  return (
                    <button
                      key={inst.key}
                      type="button"
                      onClick={() => setInstitutionFilter(inst.key)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#233044] bg-[#233044] text-white'
                          : 'border-[#DCE8F5] bg-white text-[#233044] hover:border-[#229EF2]'
                      }`}
                    >
                      <span
                        style={{ backgroundColor: colors.swatchHex }}
                        className="h-2 w-2 rounded-full shrink-0"
                        aria-hidden="true"
                      />
                      <span>{inst.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dedicated Schedule Cards */}
          <div className="space-y-4">
            {filteredSessions.length === 0 ? (
              <div className="om-card rounded-3xl px-6 py-12 text-center text-sm text-[#64748B]">
                Tidak ada sesi yang cocok dengan pencarian atau filter Anda.
              </div>
            ) : (
              filteredSessions.map((session) => {
                const colors = resolveInstitutionColors(session.institutionName, institutions);
                const status = classifySessionStatus(session);
                const isRecurring = session.sessionType === 'recurring';

                const extraCount = session.extraDates?.filter((e) => !e.cancelled).length ?? 0;
                const cancelledCount =
                  (session.overrides
                    ? Object.values(session.overrides).filter((o) => o.cancelled).length
                    : 0) + (session.extraDates?.filter((e) => e.cancelled).length ?? 0);

                return (
                  <article
                    key={session.id}
                    data-testid={`manage-session-card-${session.id}`}
                    className={`om-card rounded-3xl border p-5 transition-colors ${
                      !session.isActive
                        ? 'border-[#38B2FA]/70 bg-[#F2F7FC]/80'
                        : 'border-[#DCE8F5]'
                    }`}
                  >
                    {/* Card Header: Student, Institution, Category, Status */}
                    <div className="flex flex-col gap-4 border-b border-[#DCE8F5]/70 pb-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <img
                          src={isRecurring ? giraffeMascot : penguinMascot}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 shrink-0 rounded-2xl object-cover shadow-xs"
                        />
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-xl font-semibold text-[#233044]">{session.studentName}</h2>
                            <span
                              style={{
                                backgroundColor: colors.bgHex,
                                color: colors.textHex,
                                borderColor: colors.borderHex,
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-extrabold"
                            >
                            <span
                              style={{ backgroundColor: colors.swatchHex }}
                              className="h-2 w-2 rounded-full shrink-0"
                              aria-hidden="true"
                            />
                            {session.institutionName}
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isRecurring}
                            aria-label={`Ubah status sesi rutin untuk ${session.studentName}`}
                            data-testid={`toggle-recurring-card-${session.id}`}
                            onClick={() => handleToggleRecurringRow(session)}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors ${
                              isRecurring
                                ? 'border-[#315C46] bg-[#315C46] text-white hover:bg-[#264836]'
                                : 'border-[#DCE8F5] bg-[#F2F7FC] text-[#64748B] hover:border-[#229EF2] hover:text-[#233044]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`relative inline-flex h-3.5 w-6 items-center rounded-full transition-colors ${
                                isRecurring ? 'bg-white/30' : 'bg-[#DCE8F5]'
                              }`}
                            >
                              <span
                                className={`inline-block h-2.5 w-2.5 rounded-full bg-white transition-transform ${
                                  isRecurring ? 'translate-x-3' : 'translate-x-0.5'
                                }`}
                              />
                            </span>
                            <span>Sesi Rutin</span>
                          </button>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={session.isActive}
                            aria-label={
                              session.isActive
                                ? `Status ${session.studentName}: Masuk (klik untuk Libur)`
                                : `Status ${session.studentName}: Libur (klik untuk Masuk)`
                            }
                            data-testid={`toggle-holiday-card-${session.id}`}
                            onClick={() => handleToggleRow(session)}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors ${
                              session.isActive
                                ? 'border-[#229EF2] bg-[#229EF2] text-white hover:bg-[#1486D6]'
                                : 'border-[#DCE8F5] bg-[#F2F7FC] text-[#64748B] hover:border-[#229EF2] hover:text-[#233044]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`relative inline-flex h-3.5 w-6 items-center rounded-full transition-colors ${
                                session.isActive ? 'bg-white/30' : 'bg-[#DCE8F5]'
                              }`}
                            >
                              <span
                                className={`inline-block h-2.5 w-2.5 rounded-full bg-white transition-transform ${
                                  session.isActive ? 'translate-x-3' : 'translate-x-0.5'
                                }`}
                              />
                            </span>
                            <span>{session.isActive ? 'Masuk' : 'Libur'}</span>
                          </button>
                          {status === 'completed' && (
                            <span className="rounded-md bg-[#64748B] px-2 py-0.5 text-xs font-bold text-white">
                              Selesai
                            </span>
                          )}
                        </div>

                        <p className="text-xs font-medium text-[#64748B]">
                          Kategori:{' '}
                          <span className="font-semibold text-[#233044]">
                            {session.notes || (isRecurring ? 'Les Privat Rutin' : 'Sesi Tunggal')}
                          </span>
                          {(extraCount > 0 || cancelledCount > 0) && (
                            <span className="ml-2 font-semibold text-[#0F5C96]">
                              · {extraCount > 0 ? `${extraCount} tanggal tambahan/pindahan` : ''}
                              {extraCount > 0 && cancelledCount > 0 ? ', ' : ''}
                              {cancelledCount > 0 ? `${cancelledCount} dibatalkan` : ''}
                            </span>
                          )}
                        </p>
                      </div>
                      </div>

                      {/* Visible Action Buttons (Zero Dropdowns) */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditing(session)}
                          aria-label={`Edit ${session.studentName}`}
                          className="inline-flex items-center gap-1.5 om-btn-primary rounded-full px-4 py-2 text-xs font-extrabold text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingSession(session)}
                          aria-label={`Hapus ${session.studentName}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5B0BC] bg-white px-3 py-2 text-xs font-semibold text-[#C9364C] hover:bg-[#FFF0F3]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>

                    {/* Structured Schedule Details Grid */}
                    <dl className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                      <div>
                        <dt className="font-medium text-[#64748B]">
                          {isRecurring ? 'Hari Mengajar Default' : 'Tanggal Sesi'}
                        </dt>
                        <dd className="mt-1 font-semibold text-[#233044]">
                          {isRecurring
                            ? session.daysOfWeek.map((d) => DAY_SHORT_ID[d]).join(', ')
                            : formatDisplayDate(session.date)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-medium text-[#64748B]">
                          {isRecurring ? 'Jam Mengajar Default' : 'Jam Mengajar'}
                        </dt>
                        <dd className="mt-1 inline-flex items-center gap-1 font-semibold text-[#233044] tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-[#315C46]" aria-hidden="true" />
                          {session.startTime} – {session.endTime} (
                          {formatDurationLabel(session.durationMinutes)})
                        </dd>
                      </div>
                      <div>
                        <dt className="font-medium text-[#64748B]">Pola / Rentang</dt>
                        <dd className="mt-1 font-semibold text-[#233044]">
                          {formatRecurrenceSummary(session)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-medium text-[#64748B]">Tarif Mengajar</dt>
                        <dd className="mt-1 font-display text-base font-semibold text-[#F05E5B] tabular-nums">
                          {session.price !== undefined
                            ? `${formatRupiah(session.price)} / sesi`
                            : 'Tidak diatur'}
                        </dd>
                      </div>
                    </dl>
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Simplified Full Edit Modal with Section 1 (Default Schedule) + Section 2 (Individual Date Adjustments) */}
      {editingSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-session-title"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#233044]/55 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-3xl om-card rounded-3xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4 border-b border-[#DCE8F5] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#229EF2]">
                  {editingSession.sessionType === 'recurring' ? 'Jadwal Rutin' : 'Sesi Sekali'}
                </p>
                <h2 id="edit-session-title" className="text-2xl font-bold text-[#233044]">
                  Edit Jadwal: {editingSession.studentName}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup modal edit"
                onClick={() => setEditingSessionId(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#E6F5FF] hover:text-[#229EF2]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} noValidate className="mt-5 space-y-6">
              {/* Active / Pause & Sesi Rutin ON/OFF Toggles */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE8F5] bg-[#F2F7FC] px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#233044]">Status Jadwal</p>
                    <p className="text-[11px] text-[#64748B]">
                      {editIsActive
                        ? 'Aktif — tampil di kalender.'
                        : 'Dijeda (Libur) — tidak tampil.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditIsActive((p) => !p);
                      setEditConflict(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors shrink-0 ${
                      editIsActive
                        ? 'bg-[#315C46] text-white hover:bg-[#264836]'
                        : 'bg-[#229EF2] text-white hover:bg-[#1486D6]'
                    }`}
                  >
                    {editIsActive ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Aktif</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Dijeda</span>
                      </>
                    )}
                  </button>
                </div>

                <div
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                    editSessionType === 'recurring'
                      ? 'border-[#315C46] bg-[#E0ECE5]/55'
                      : 'border-[#DCE8F5] bg-[#F2F7FC]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#233044]">Sesi Rutin</p>
                    <p className="text-[11px] text-[#64748B]">
                      {editSessionType === 'recurring'
                        ? 'Berulang otomatis sesuai pola.'
                        : 'Hanya berlangsung satu kali.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={editSessionType === 'recurring'}
                    aria-label="Toggle Sesi Rutin di Edit"
                    data-testid="edit-toggle-recurring-switch"
                    onClick={() => {
                      setEditConflict(null);
                      if (editSessionType === 'recurring') {
                        setEditSessionType('one-time');
                      } else {
                        setEditSessionType('recurring');
                        if (editDaysOfWeek.length === 0 && editDate) {
                          setEditDaysOfWeek([getDayOfWeekFromDate(editDate)]);
                        }
                      }
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                      editSessionType === 'recurring'
                        ? 'border-[#315C46] bg-[#315C46]'
                        : 'border-[#DCE8F5] bg-[#C9D7E8]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                        editSessionType === 'recurring' ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Section 1: Pengaturan Jadwal Default */}
              <div className="space-y-4">
                <h3 className="text-base font-semibold text-[#233044]">
                  Pengaturan Jadwal Default
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-student" className="block text-xs font-medium text-[#233044]">
                      Nama Siswa *
                    </label>
                    <input
                      id="edit-student"
                      type="text"
                      value={editStudentName}
                      onChange={(e) => setEditStudentName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm text-[#233044] focus:border-[#229EF2] focus:outline-none"
                    />
                    {editErrors.studentName && (
                      <p className="mt-1 text-xs font-medium text-[#229EF2]">
                        {editErrors.studentName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="edit-institution"
                      className="block text-xs font-medium text-[#233044]"
                    >
                      Nama Lembaga *
                    </label>
                    <input
                      id="edit-institution"
                      type="text"
                      value={editInstitutionName}
                      onChange={(e) => setEditInstitutionName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm text-[#233044] focus:border-[#229EF2] focus:outline-none"
                    />
                    {editErrors.institutionName && (
                      <p className="mt-1 text-xs font-medium text-[#229EF2]">
                        {editErrors.institutionName}
                      </p>
                    )}
                  </div>
                </div>

                {editSessionType === 'recurring' && (
                  <div>
                    <span className="block text-xs font-medium text-[#233044]">
                      Hari Mengajar Default *
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {DAYS_OF_WEEK.map((d) => {
                        const selected = editDaysOfWeek.includes(d);
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setEditConflict(null);
                              setEditDaysOfWeek((prev) =>
                                prev.includes(d)
                                  ? prev.filter((x) => x !== d)
                                  : DAYS_OF_WEEK.filter((x) => [...prev, d].includes(x)),
                              );
                            }}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                              selected
                                ? 'border-[#315C46] bg-[#315C46] text-white'
                                : 'border-[#DCE8F5] bg-white text-[#233044] hover:border-[#315C46]'
                            }`}
                          >
                            {DAY_SHORT_ID[d]}
                          </button>
                        );
                      })}
                    </div>
                    {editErrors.daysOfWeek && (
                      <p className="mt-1 text-xs font-medium text-[#229EF2]">
                        {editErrors.daysOfWeek}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="edit-date" className="block text-xs font-medium text-[#233044]">
                      {editSessionType === 'recurring' ? 'Tanggal Mulai Seri' : 'Tanggal Sesi'}
                    </label>
                    <input
                      id="edit-date"
                      type="date"
                      value={editDate}
                      onChange={(e) => {
                        setEditDate(e.target.value);
                        setEditConflict(null);
                      }}
                      className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-start" className="block text-xs font-medium text-[#233044]">
                      {editSessionType === 'recurring' ? 'Jam Mulai Default' : 'Jam Mulai'}
                    </label>
                    <input
                      id="edit-start"
                      type="time"
                      value={editStartTime}
                      onChange={(e) => {
                        setEditStartTime(e.target.value);
                        setEditConflict(null);
                        if (editDurationPreset !== 'custom') {
                          setEditEndTime(calculateEndTime(e.target.value, Number(editDurationPreset)));
                        }
                      }}
                      className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-end" className="block text-xs font-medium text-[#233044]">
                      {editSessionType === 'recurring' ? 'Jam Selesai Default' : 'Jam Selesai'}
                    </label>
                    <input
                      id="edit-end"
                      type="time"
                      value={editEndTime}
                      onChange={(e) => {
                        setEditEndTime(e.target.value);
                        setEditConflict(null);
                        const diff = calculateDurationMinutes(editStartTime, e.target.value);
                        setEditDurationPreset(diff > 0 ? detectDurationPreset(diff) : 'custom');
                      }}
                      className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                    />
                    {editErrors.endTime && (
                      <p className="mt-1 text-xs font-medium text-[#229EF2]">
                        {editErrors.endTime}
                      </p>
                    )}
                  </div>
                </div>

                {editSessionType === 'recurring' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="edit-interval" className="block text-xs font-medium text-[#233044]">
                        Interval Pengulangan (Minggu)
                      </label>
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          id="edit-interval"
                          type="number"
                          min={1}
                          max={12}
                          value={editIntervalWeeks}
                          onChange={(e) => setEditIntervalWeeks(Number(e.target.value) || 1)}
                          className="w-24 rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                        />
                        <span className="text-xs text-[#64748B]">
                          {editIntervalWeeks <= 1
                            ? 'Setiap minggu'
                            : `Setiap ${editIntervalWeeks} minggu sekali`}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="edit-end-date" className="block text-xs font-medium text-[#233044]">
                        Tanggal Berakhir (opsional)
                      </label>
                      <div className="mt-1 flex items-center gap-2">
                        <input
                          id="edit-end-date"
                          type="date"
                          value={editHasEndDate ? editEndDate : ''}
                          onChange={(e) => {
                            setEditHasEndDate(Boolean(e.target.value));
                            setEditEndDate(e.target.value);
                          }}
                          className="w-full rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                        />
                        {editHasEndDate && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditHasEndDate(false);
                              setEditEndDate('');
                            }}
                            className="rounded-lg border border-[#DCE8F5] px-2.5 py-2 text-xs font-semibold text-[#64748B] hover:text-[#229EF2] whitespace-nowrap"
                          >
                            Berlanjut
                          </button>
                        )}
                      </div>
                      {editErrors.endDate && (
                        <p className="mt-1 text-xs font-medium text-[#229EF2]">
                          {editErrors.endDate}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Option Tambah Jadwal langsung di atas Tarif Mengajar untuk sesi non-rutin */}
                {editSessionType === 'one-time' && (
                  <div
                    data-testid="nonrecurring-extra-dates-section"
                    className="space-y-3 rounded-xl border border-[#DCE8F5] bg-[#F2F7FC]/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#233044]">
                          Jadwal Tambahan
                        </p>
                        <p className="text-xs text-[#64748B]">
                          Tambahkan tanggal jadwal lain langsung untuk sesi non-rutin ini.
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="edit-add-schedule-btn"
                        onClick={() => {
                          setModalExtraOpen((p) => !p);
                          setModalExtraStart(editStartTime);
                          setModalExtraEnd(editEndTime);
                          setModalAdjError(null);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#45B8FC] bg-[#E6F5FF] px-3.5 py-2 text-xs font-bold text-[#0F5C96] hover:bg-[#D2ECFF] shrink-0"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tambah Jadwal</span>
                      </button>
                    </div>

                    {modalAdjError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-[#F5B0BC] bg-[#FFF0F3] px-3.5 py-2.5 text-xs font-medium text-[#942336]"
                      >
                        {modalAdjError}
                      </div>
                    )}

                    {modalAdjSuccess && (
                      <div
                        role="status"
                        className="rounded-xl border border-[#315C46] bg-[#E0ECE5] px-3.5 py-2.5 text-xs font-semibold text-[#1F4230]"
                      >
                        {modalAdjSuccess}
                      </div>
                    )}

                    {modalExtraOpen && (
                      <div className="rounded-xl border border-[#45B8FC] bg-[#EBF7FF]/70 p-3.5 space-y-3">
                        <p className="text-xs font-semibold text-[#233044]">
                          Pilih tanggal jadwal tambahan (menyalin jam {editStartTime}–{editEndTime})
                        </p>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4 sm:items-end">
                          <div>
                            <label
                              htmlFor="edit-extra-date"
                              className="block text-[11px] font-medium text-[#233044]"
                            >
                              Tanggal *
                            </label>
                            <input
                              id="edit-extra-date"
                              type="date"
                              value={modalExtraDate}
                              onChange={(e) => {
                                setModalExtraDate(e.target.value);
                                setModalAdjError(null);
                              }}
                              className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#233044]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="edit-extra-start"
                              className="block text-[11px] font-medium text-[#233044]"
                            >
                              Jam Mulai
                            </label>
                            <input
                              id="edit-extra-start"
                              type="time"
                              value={modalExtraStart}
                              onChange={(e) => {
                                const dur = calculateDurationMinutes(modalExtraStart, modalExtraEnd);
                                setModalExtraStart(e.target.value);
                                if (dur >= 15) {
                                  setModalExtraEnd(calculateEndTime(e.target.value, dur));
                                }
                                setModalAdjError(null);
                              }}
                              className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#233044]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="edit-extra-end"
                              className="block text-[11px] font-medium text-[#233044]"
                            >
                              Jam Selesai
                            </label>
                            <input
                              id="edit-extra-end"
                              type="time"
                              value={modalExtraEnd}
                              onChange={(e) => {
                                setModalExtraEnd(e.target.value);
                                setModalAdjError(null);
                              }}
                              className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#233044]"
                            />
                          </div>
                          <button
                            type="button"
                            data-testid="edit-confirm-add-schedule-btn"
                            onClick={() => {
                              setModalAdjError(null);
                              setModalAdjSuccess(null);

                              if (!isValidDateString(modalExtraDate)) {
                                setModalAdjError('Tanggal tidak valid: Pilih tanggal yang valid.');
                                return;
                              }
                              if (
                                !isValidTimeString(modalExtraStart) ||
                                !isValidTimeString(modalExtraEnd) ||
                                calculateDurationMinutes(modalExtraStart, modalExtraEnd) < 15
                              ) {
                                setModalAdjError(
                                  'Jam tidak valid: Jam selesai harus minimal 15 menit setelah jam mulai.',
                                );
                                return;
                              }
                              if (modalExtraDate === editDate) {
                                setModalAdjError(
                                  `Tanggal sudah ada: ${formatDisplayDate(modalExtraDate)} sudah menjadi Tanggal Sesi utama.`,
                                );
                                return;
                              }

                              if (editingSession.sessionType === 'one-time') {
                                const res = onAddExtraDate(editingSession.id, {
                                  date: modalExtraDate,
                                  startTime: modalExtraStart,
                                  endTime: modalExtraEnd,
                                });
                                if (!res.ok) {
                                  setModalAdjError(
                                    `${res.errorTitle ?? 'Gagal'}: ${res.errorMessage ?? ''}`.trim(),
                                  );
                                  return;
                                }
                              } else {
                                // User switched recurring -> non-recurring inside modal before clicking Simpan Perubahan
                                if (pendingDraftExtras.some((p) => p.date === modalExtraDate)) {
                                  setModalAdjError(
                                    `Tanggal sudah ada: ${formatDisplayDate(modalExtraDate)} sudah ditambahkan.`,
                                  );
                                  return;
                                }
                                if (editIsActive && !editingSession.isCancelled) {
                                  const otherSessions = sessions.filter(
                                    (s) => s.id !== editingSession.id,
                                  );
                                  const conflict = checkOccurrenceDateConflict(
                                    editingSession.id,
                                    modalExtraDate,
                                    modalExtraStart,
                                    modalExtraEnd,
                                    otherSessions,
                                  );
                                  if (conflict.hasConflict) {
                                    setModalAdjError(
                                      `${conflict.title ?? 'Jadwal Bentrok!'}: ${conflict.message ?? ''}`.trim(),
                                    );
                                    return;
                                  }
                                }
                                const dur = calculateDurationMinutes(modalExtraStart, modalExtraEnd);
                                setPendingDraftExtras((prev) =>
                                  [
                                    ...prev,
                                    {
                                      date: modalExtraDate,
                                      startTime: modalExtraStart,
                                      endTime: modalExtraEnd,
                                      durationMinutes: dur,
                                    },
                                  ].sort((a, b) => a.date.localeCompare(b.date)),
                                );
                              }

                              setModalExtraOpen(false);
                              setModalAdjSuccess(
                                `Jadwal ${formatDisplayDate(modalExtraDate)} (${modalExtraStart}–${modalExtraEnd}) ditambahkan.`,
                              );
                            }}
                            className="om-btn-primary rounded-full px-4 py-2 text-xs font-extrabold text-white"
                          >
                            Tambahkan
                          </button>
                        </div>
                      </div>
                    )}

                    {(editingSession.extraDates ?? []).filter((e) => !e.cancelled).length > 0 && (
                      <div className="space-y-2">
                        {(editingSession.extraDates ?? [])
                          .filter((e) => !e.cancelled)
                          .map((extra) => {
                            const occ = buildOccurrenceForDate(editingSession, extra.date);
                            if (!occ) return null;
                            return renderOccurrenceRow(editingSession, occ);
                          })}
                      </div>
                    )}

                    {pendingDraftExtras.length > 0 && (
                      <div className="space-y-2">
                        {pendingDraftExtras.map((draftExtra) => (
                          <div
                            key={draftExtra.date}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#45B8FC] bg-[#EBF7FF]/75 px-3 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-bold text-[#233044]">
                                {formatDisplayDate(draftExtra.date)}
                              </span>
                              <span className="ml-2 rounded border border-[#7BCBFF] bg-[#E6F5FF] px-1.5 py-0.5 text-[11px] font-bold text-[#0F5C96]">
                                Jadwal Tambahan
                              </span>
                              <p className="mt-0.5 font-semibold text-[#64748B] tabular-nums">
                                {draftExtra.startTime} – {draftExtra.endTime} (
                                {formatDurationLabel(draftExtra.durationMinutes)})
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label={`Hapus tanggal ${formatDisplayDate(draftExtra.date)}`}
                              onClick={() =>
                                setPendingDraftExtras((prev) =>
                                  prev.filter((d) => d.date !== draftExtra.date),
                                )
                              }
                              className="rounded-lg border border-[#DCE8F5] bg-white p-1.5 text-[#64748B] hover:border-[#229EF2] hover:text-[#229EF2]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-price" className="block text-xs font-medium text-[#233044]">
                      Tarif Mengajar (Rp, opsional)
                    </label>
                    <input
                      id="edit-price"
                      type="text"
                      inputMode="numeric"
                      value={editPriceInput}
                      onChange={(e) => setEditPriceInput(e.target.value)}
                      placeholder="150000"
                      className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                    />
                    {editErrors.price && (
                      <p className="mt-1 text-xs font-medium text-[#229EF2]">{editErrors.price}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="edit-notes" className="block text-xs font-medium text-[#233044]">
                      Catatan (opsional)
                    </label>
                    <input
                      id="edit-notes"
                      type="text"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm text-[#233044] focus:border-[#229EF2] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#DCE8F5] pt-4">
                <button
                  type="button"
                  onClick={() => setEditingSessionId(null)}
                  className="rounded-lg border border-[#DCE8F5] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#233044] hover:bg-[#F2F7FC]"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#229EF2] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1486D6]"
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
          aria-labelledby="delete-session-title"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#233044]/55 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm om-card rounded-3xl p-6">
            <h2 id="delete-session-title" className="font-display text-xl font-semibold text-[#233044]">
              Hapus {deletingSession.sessionType === 'recurring' ? 'Seri Rutin?' : 'Sesi?'}
            </h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Jadwal ini akan dihapus secara permanen untuk{' '}
              <strong className="text-[#233044]">{deletingSession.studentName}</strong> (
              {deletingSession.institutionName}).
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingSession(null)}
                className="rounded-lg border border-[#DCE8F5] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#233044]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = deletingSession.id;
                  const name = deletingSession.studentName;
                  onDeleteSession(id);
                  setDeletingSession(null);
                  setStatusNotice(`Jadwal ${name} dihapus.`);
                }}
                className="rounded-lg bg-[#C9364C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A8273B]"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {toggleConflictAlert?.conflict.conflictingOccurrence && (
        <ConflictModal
          conflict={toggleConflictAlert.conflict}
          attemptedContext={`Jadwal ${toggleConflictAlert.session.studentName} belum dapat diaktifkan karena bertabrakan dengan jadwal aktif lain.`}
          primaryLabel="Kembali ke Daftar"
          onClose={() => setToggleConflictAlert(null)}
          testId="toggle-conflict-modal"
        />
      )}

      {editConflict?.hasConflict && editConflict.conflictingOccurrence && (
        <ConflictModal
          conflict={editConflict}
          attemptedContext={
            editStudentName.trim()
              ? `Perubahan jadwal ${editStudentName.trim()} belum dapat disimpan.`
              : 'Perubahan jadwal belum dapat disimpan.'
          }
          primaryLabel="Kembali ke Form"
          onClose={() => setEditConflict(null)}
          testId="edit-conflict-modal"
        />
      )}

      {actionAlert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="action-alert-modal-title"
          className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-[#233044]/45 p-4 backdrop-blur-[2px]"
          onClick={() => setActionAlert(null)}
        >
          <div
            className="om-card w-full max-w-md rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF0F3] text-[#C9364C]">
                  <AlertTriangle className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-extrabold text-[#C9364C]">Jadwal Bentrok Terdeteksi</p>
                  <h2
                    id="action-alert-modal-title"
                    className="font-display text-xl font-semibold text-[#233044]"
                  >
                    {actionAlert.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup peringatan"
                onClick={() => setActionAlert(null)}
                className="rounded-full p-1.5 text-[#64748B] hover:bg-[#F2F7FC] hover:text-[#233044]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-sm font-semibold text-[#233044]">{actionAlert.message}</p>
            <div className="flex justify-end gap-2 border-t border-[#E4EDF7] pt-3">
              <button
                type="button"
                onClick={() => setActionAlert(null)}
                className="om-btn-primary rounded-full px-5 py-2.5 text-xs font-extrabold text-white"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

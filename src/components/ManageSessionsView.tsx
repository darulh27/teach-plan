import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ToggleActiveResult } from '../App';
import {
  CalendarSession,
  ConflictCheckResult,
  DAYS_OF_WEEK,
  DAY_SHORT_EN,
  DayOfWeek,
  DurationPreset,
  InstitutionProfile,
  SessionType,
  ValidationResult,
} from '../types/schedule';
import {
  addDaysToDateString,
  calculateDurationMinutes,
  calculateEndTime,
  detectDurationPreset,
  expandSessionsInRange,
  findCalendarConflict,
  formatDisplayDate,
  formatDurationLabel,
  formatRecurrenceSummary,
  formatRupiah,
  getDayOfWeekFromDate,
  normalizeInstitutionKey,
  parsePriceInput,
  resolveInstitutionColors,
  toLocalDateString,
  toLocalTimeString,
  validateSessionInput,
} from '../utils/scheduleLogic';
import { BotanicalSprig } from './BotanicalMotifs';

type ManageStatusFilter = 'all' | 'upcoming' | 'completed' | 'cancelled';

interface ManageSessionsViewProps {
  sessions: CalendarSession[];
  institutions: InstitutionProfile[];
  initialEditSessionId?: string | null;
  onClearInitialEdit?: () => void;
  onUpdateSession: (updated: CalendarSession) => void;
  onDeleteSession: (id: string) => void;
  onToggleActive: (id: string) => ToggleActiveResult;
  onCancelSingleOccurrence: (sessionId: string, date: string) => void;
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
  onCancelSingleOccurrence,
  onDeleteSingleOccurrence,
  onGoToAdd,
}: ManageSessionsViewProps) {
  const todayDate = useMemo(() => toLocalDateString(), []);
  const nowTime = useMemo(() => toLocalTimeString(), []);

  const [searchQuery, setSearchQuery] = useState('');
  const [institutionFilter, setInstitutionFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | SessionType>('all');
  const [statusFilter, setStatusFilter] = useState<ManageStatusFilter>('all');

  const [expandedSeriesId, setExpandedSeriesId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [toggleConflictAlert, setToggleConflictAlert] = useState<{
    session: CalendarSession;
    conflict: ConflictCheckResult;
  } | null>(null);

  // Edit modal state
  const [editingSession, setEditingSession] = useState<CalendarSession | null>(null);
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

  // Delete confirmation state
  const [deletingSession, setDeletingSession] = useState<CalendarSession | null>(null);

  const startEditing = (session: CalendarSession) => {
    setEditingSession(session);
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

  const classifySessionStatus = (s: CalendarSession): 'upcoming' | 'completed' | 'cancelled' => {
    if (!s.isActive || s.isCancelled) return 'cancelled';
    if (s.sessionType === 'one-time') {
      const done = s.date < todayDate || (s.date === todayDate && s.endTime <= nowTime);
      return done ? 'completed' : 'upcoming';
    }
    if (s.endDate && s.endDate < todayDate) {
      return 'completed';
    }
    return 'upcoming';
  };

  const filteredSessions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...sessions]
      .sort((a, b) => {
        if (a.sessionType !== b.sessionType) {
          return a.sessionType === 'one-time' ? -1 : 1;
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
          const hasCancelledOverrides =
            s.sessionType === 'recurring' &&
            Boolean(s.overrides && Object.values(s.overrides).some((o) => o.cancelled));
          if (statusFilter === 'cancelled') {
            if (status !== 'cancelled' && !hasCancelledOverrides) return false;
          } else if (status !== statusFilter) {
            return false;
          }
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
    const result = onToggleActive(session.id);
    if (!result.ok && result.conflict) {
      setStatusNotice(null);
      setToggleConflictAlert({ session, conflict: result.conflict });
      return;
    }
    if (result.ok) {
      setStatusNotice(
        result.nextIsActive
          ? `${session.studentName} resumed as Active.`
          : `${session.studentName} paused (Holiday / Inactive).`,
      );
    }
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
    setEditingSession(null);
    setToggleConflictAlert(null);
    setStatusNotice(`Updated schedule for ${updated.studentName}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="font-accent text-base italic text-[#923D52]">
              One-time events & recurring series
            </span>
            <BotanicalSprig className="hidden h-5 w-12 sm:block" />
          </div>
          <h1 className="mt-0.5 font-display text-3xl tracking-tight text-[#45363A] sm:text-4xl text-balance">
            Manage Sessions
          </h1>
          <p className="mt-1 text-sm text-[#897A76]">
            Search students, filter by institution or session type, inspect recurring occurrences,
            or toggle holiday pauses.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#923D52] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#7D3245] whitespace-nowrap shrink-0 sm:text-sm"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Session</span>
        </button>
      </div>

      {/* Conflict Alert when re-activating a paused series */}
      {toggleConflictAlert && toggleConflictAlert.conflict.conflictingOccurrence && (
        <div
          role="alert"
          data-testid="toggle-conflict-alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-[#D99AA5] bg-[#F0D9D7]/70 p-4 text-[#45363A]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-[#923D52] shrink-0" aria-hidden="true" />
            <div className="space-y-1 text-sm">
              <p className="font-bold text-[#923D52]">
                Cannot resume {toggleConflictAlert.session.studentName}:{' '}
                {toggleConflictAlert.conflict.title}
              </p>
              <p className="text-xs text-[#45363A]">
                {toggleConflictAlert.conflict.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close conflict alert"
            onClick={() => setToggleConflictAlert(null)}
            className="rounded p-1 text-[#923D52] hover:bg-[#F0D9D7]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {statusNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#A8B59A] bg-[#E3E9D9]/75 px-4 py-3 text-sm text-[#405C48]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-semibold">{statusNotice}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setStatusNotice(null)}
            className="rounded p-1 hover:bg-[#C7D3B7]/50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {sessions.length === 0 ? (
        <section className="rounded-2xl border border-[#E6D9C8] bg-white px-6 py-14 text-center">
          <p className="font-display text-2xl text-[#45363A]">No Saved Sessions Yet</p>
          <p className="mt-1.5 text-sm text-[#897A76]">
            Add your first one-time or recurring teaching session to manage it here.
          </p>
          <button
            type="button"
            onClick={onGoToAdd}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#923D52] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#7D3245]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add First Session</span>
          </button>
        </section>
      ) : (
        <section className="space-y-4">
          {/* Search & Filters Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E6D9C8] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#897A76]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search by student name"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student, institution, or notes..."
                className="w-full rounded-lg border border-[#DDD0BE] bg-[#FAF8F6] py-2 pl-9 pr-3.5 text-sm text-[#45363A] placeholder:text-[#897A76]/70 focus:border-[#923D52] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Type segmented filter */}
              <div
                role="group"
                aria-label="Filter by session type"
                className="inline-flex items-center gap-1 rounded-lg border border-[#DDD0BE] bg-[#FAF8F6] p-1"
              >
                {(
                  [
                    { id: 'all', label: 'All Types' },
                    { id: 'one-time', label: 'One-Time' },
                    { id: 'recurring', label: 'Recurring' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTypeFilter(t.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                      typeFilter === t.id
                        ? 'bg-[#923D52] text-white'
                        : 'text-[#897A76] hover:text-[#45363A]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Status filter */}
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as ManageStatusFilter)}
                className="rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-xs font-bold text-[#45363A] focus:border-[#923D52] focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="upcoming">Upcoming</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled / Paused</option>
              </select>

              {/* Institution filter */}
              <select
                aria-label="Filter by institution"
                value={institutionFilter}
                onChange={(e) => setInstitutionFilter(e.target.value)}
                className="rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-xs font-bold text-[#45363A] focus:border-[#923D52] focus:outline-none"
              >
                <option value="all">All Institutions</option>
                {institutions.map((inst) => (
                  <option key={inst.key} value={inst.key}>
                    {inst.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Sessions List */}
          <div className="space-y-3">
            {filteredSessions.length === 0 ? (
              <div className="rounded-2xl border border-[#E6D9C8] bg-white px-6 py-12 text-center text-sm text-[#897A76]">
                No sessions match your current search or filter criteria.
              </div>
            ) : (
              filteredSessions.map((session) => {
                const colors = resolveInstitutionColors(session.institutionName, institutions);
                const status = classifySessionStatus(session);
                const isExpanded = expandedSeriesId === session.id;
                const previewOccurrences = isExpanded
                  ? expandSessionsInRange(
                      [session],
                      session.date > todayDate ? session.date : todayDate,
                      addDaysToDateString(
                        session.date > todayDate ? session.date : todayDate,
                        60,
                      ),
                      { includeInactiveOrCancelled: true },
                    ).slice(0, 8)
                  : [];

                return (
                  <div
                    key={session.id}
                    data-testid={`manage-session-card-${session.id}`}
                    className={`rounded-2xl border border-[#E6D9C8] bg-white p-4 transition-colors sm:p-5 ${
                      !session.isActive ? 'opacity-75 bg-[#FAF8F6]' : ''
                    }`}
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex items-start gap-3.5 min-w-0">
                        {/* Active / Pause Switch */}
                        <div className="pt-0.5 shrink-0">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={session.isActive}
                            aria-label={`Toggle active status for ${session.studentName}`}
                            onClick={() => handleToggleRow(session)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-100 ${
                              session.isActive
                                ? 'border-[#405C48] bg-[#405C48]'
                                : 'border-[#DDD0BE] bg-[#E9E5DF]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform duration-100 ${
                                session.isActive ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-xl text-[#45363A]">
                              {session.studentName}
                            </h2>
                            <span className="text-xs font-semibold text-[#897A76]">·</span>
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#45363A]">
                              <span
                                style={{ backgroundColor: colors.swatchHex }}
                                className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                                aria-hidden="true"
                              />
                              <span>{session.institutionName}</span>
                            </span>
                            <span className="text-xs font-semibold text-[#897A76]">·</span>
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-bold ${
                                status === 'cancelled'
                                  ? 'text-[#923D52]'
                                  : status === 'completed'
                                    ? 'text-[#897A76]'
                                    : 'text-[#405C48]'
                              }`}
                            >
                              {session.sessionType === 'recurring' ? (
                                <Repeat className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <Calendar className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>
                                {status === 'cancelled'
                                  ? 'Paused / Cancelled'
                                  : status === 'completed'
                                    ? 'Completed'
                                    : session.sessionType === 'recurring'
                                      ? 'Active Recurring'
                                      : 'Upcoming One-Time'}
                              </span>
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#897A76] tabular-nums">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#45363A]">
                              <Clock className="h-3.5 w-3.5 text-[#C4A36A]" aria-hidden="true" />
                              {session.startTime} – {session.endTime} (
                              {formatDurationLabel(session.durationMinutes)})
                            </span>
                            <span>{formatRecurrenceSummary(session)}</span>
                            {session.price !== undefined && (
                              <span className="font-bold text-[#923D52]">
                                {formatRupiah(session.price)} / session
                              </span>
                            )}
                          </div>

                          {session.notes && (
                            <p className="text-xs text-[#897A76]">{session.notes}</p>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {session.sessionType === 'recurring' && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSeriesId((prev) =>
                                prev === session.id ? null : session.id,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DDD0BE] bg-[#FAF8F6] px-3 py-1.5 text-xs font-bold text-[#45363A] hover:border-[#405C48]"
                          >
                            <span>Occurrences</span>
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditing(session)}
                          aria-label={`Edit ${session.studentName}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DDD0BE] bg-white px-3 py-1.5 text-xs font-bold text-[#45363A] hover:border-[#923D52]/50 hover:text-[#923D52]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingSession(session)}
                          aria-label={`Delete ${session.studentName}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E3C0BD] bg-white px-3 py-1.5 text-xs font-bold text-[#923D52] hover:bg-[#F0D9D7]/60"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>

                    {/* Expandable Occurrences List for Recurring Series */}
                    {isExpanded && session.sessionType === 'recurring' && (
                      <div className="mt-4 border-t border-[#E6D9C8] pt-3">
                        <p className="text-xs font-bold text-[#405C48] mb-2">
                          Upcoming Occurrences in This Series (next 60 days):
                        </p>
                        {previewOccurrences.length === 0 ? (
                          <p className="text-xs text-[#897A76]">
                            No upcoming occurrences scheduled in the next 60 days.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                            {previewOccurrences.map((occ) => (
                              <div
                                key={occ.occurrenceKey}
                                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                                  occ.isCancelled
                                    ? 'border-[#E3C0BD] bg-[#F0D9D7]/40 text-[#923D52]'
                                    : 'border-[#E6D9C8] bg-[#FAF8F6] text-[#45363A]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="font-bold truncate">
                                    {formatDisplayDate(occ.date)}
                                  </p>
                                  <p className="text-[11px] tabular-nums opacity-85">
                                    {occ.startTime}–{occ.endTime}
                                    {occ.isCancelled ? ' · Cancelled' : ''}
                                  </p>
                                </div>
                                {!occ.isCancelled && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => onCancelSingleOccurrence(session.id, occ.date)}
                                      title="Cancel only this occurrence"
                                      className="rounded px-1.5 py-0.5 text-[11px] font-bold text-[#923D52] hover:bg-[#F0D9D7]"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteSingleOccurrence(session.id, occ.date)}
                                      title="Remove occurrence"
                                      className="rounded p-1 text-[#897A76] hover:text-[#923D52]"
                                    >
                                      <X className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Full Edit Modal */}
      {editingSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-session-title"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#45363A]/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-xl rounded-2xl border border-[#E6D9C8] bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4 border-b border-[#E6D9C8] pb-4">
              <h2 id="edit-session-title" className="font-display text-2xl text-[#45363A]">
                Edit {editingSession.sessionType === 'recurring' ? 'Recurring Series' : 'Session'}
              </h2>
              <button
                type="button"
                aria-label="Close edit modal"
                onClick={() => setEditingSession(null)}
                className="rounded-lg p-1.5 text-[#897A76] hover:bg-[#F0D9D7]/60 hover:text-[#923D52]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} noValidate className="mt-4 space-y-4">
              {editConflict?.hasConflict && editConflict.conflictingOccurrence && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#D99AA5] bg-[#F0D9D7]/70 p-3.5 text-xs text-[#45363A]"
                >
                  <p className="font-bold text-[#923D52]">{editConflict.title}</p>
                  <p className="mt-1">{editConflict.message}</p>
                </div>
              )}

              <div className="flex items-center justify-between rounded-xl border border-[#E6D9C8] bg-[#FAF8F6] px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-bold text-[#45363A]">Active Status</p>
                  <p className="text-[11px] text-[#897A76]">
                    Pause when student is on holiday without deleting history
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={editIsActive}
                  aria-label="Active status in edit modal"
                  onClick={() => {
                    setEditIsActive((p) => !p);
                    setEditConflict(null);
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-100 ${
                    editIsActive
                      ? 'border-[#405C48] bg-[#405C48]'
                      : 'border-[#DDD0BE] bg-[#E9E5DF]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform duration-100 ${
                      editIsActive ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-student" className="block text-xs font-bold text-[#45363A]">
                    Student Name
                  </label>
                  <input
                    id="edit-student"
                    type="text"
                    value={editStudentName}
                    onChange={(e) => setEditStudentName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm text-[#45363A] focus:border-[#923D52] focus:outline-none"
                  />
                  {editErrors.studentName && (
                    <p className="mt-1 text-xs text-[#923D52]">{editErrors.studentName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="edit-institution" className="block text-xs font-bold text-[#45363A]">
                    Institution Name
                  </label>
                  <input
                    id="edit-institution"
                    type="text"
                    value={editInstitutionName}
                    onChange={(e) => setEditInstitutionName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm text-[#45363A] focus:border-[#923D52] focus:outline-none"
                  />
                  {editErrors.institutionName && (
                    <p className="mt-1 text-xs text-[#923D52]">{editErrors.institutionName}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="edit-date" className="block text-xs font-bold text-[#45363A]">
                    {editSessionType === 'recurring' ? 'Start Date' : 'Date'}
                  </label>
                  <input
                    id="edit-date"
                    type="date"
                    value={editDate}
                    onChange={(e) => {
                      setEditDate(e.target.value);
                      setEditConflict(null);
                    }}
                    className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm tabular-nums text-[#45363A] focus:border-[#923D52] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="edit-start" className="block text-xs font-bold text-[#45363A]">
                    Start Time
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
                    className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm tabular-nums text-[#45363A] focus:border-[#923D52] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="edit-end" className="block text-xs font-bold text-[#45363A]">
                    End Time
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
                    className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm tabular-nums text-[#45363A] focus:border-[#923D52] focus:outline-none"
                  />
                  {editErrors.endTime && (
                    <p className="mt-1 text-xs text-[#923D52]">{editErrors.endTime}</p>
                  )}
                </div>
              </div>

              {editSessionType === 'recurring' && (
                <div className="space-y-3 rounded-xl border border-[#C7D3B7] bg-[#E3E9D9]/35 p-3.5">
                  <div>
                    <span className="block text-xs font-bold text-[#45363A]">Teaching Days</span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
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
                            className={`rounded-md border px-2.5 py-1 text-xs font-bold ${
                              selected
                                ? 'border-[#405C48] bg-[#405C48] text-white'
                                : 'border-[#DDD0BE] bg-white text-[#45363A]'
                            }`}
                          >
                            {DAY_SHORT_EN[d]}
                          </button>
                        );
                      })}
                    </div>
                    {editErrors.daysOfWeek && (
                      <p className="mt-1 text-xs text-[#923D52]">{editErrors.daysOfWeek}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#45363A]">
                        Interval (Weeks)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={editIntervalWeeks}
                        onChange={(e) => setEditIntervalWeeks(Number(e.target.value) || 1)}
                        className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-1.5 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#45363A]">
                        End Date (optional)
                      </label>
                      <input
                        type="date"
                        value={editHasEndDate ? editEndDate : ''}
                        onChange={(e) => {
                          setEditHasEndDate(Boolean(e.target.value));
                          setEditEndDate(e.target.value);
                        }}
                        className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-1.5 text-sm tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-price" className="block text-xs font-bold text-[#45363A]">
                    Teaching Fee (Rp, optional)
                  </label>
                  <input
                    id="edit-price"
                    type="text"
                    inputMode="numeric"
                    value={editPriceInput}
                    onChange={(e) => setEditPriceInput(e.target.value)}
                    placeholder="150000"
                    className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm tabular-nums text-[#45363A] focus:border-[#923D52] focus:outline-none"
                  />
                  {editErrors.price && (
                    <p className="mt-1 text-xs text-[#923D52]">{editErrors.price}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="edit-notes" className="block text-xs font-bold text-[#45363A]">
                    Notes (optional)
                  </label>
                  <input
                    id="edit-notes"
                    type="text"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm text-[#45363A] focus:border-[#923D52] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E6D9C8] pt-4">
                <button
                  type="button"
                  onClick={() => setEditingSession(null)}
                  className="rounded-lg border border-[#DDD0BE] bg-white px-4 py-2 text-xs font-bold text-[#45363A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#923D52] px-4 py-2 text-xs font-bold text-white hover:bg-[#7D3245]"
                >
                  Save Changes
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
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#45363A]/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E6D9C8] bg-white p-6 shadow-xl">
            <h2 id="delete-session-title" className="font-display text-xl text-[#45363A]">
              Delete {deletingSession.sessionType === 'recurring' ? 'Recurring Series?' : 'Session?'}
            </h2>
            <p className="mt-2 text-sm text-[#897A76]">
              This will permanently remove{' '}
              <strong className="text-[#45363A]">{deletingSession.studentName}</strong> (
              {deletingSession.institutionName}).
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingSession(null)}
                className="rounded-lg border border-[#DDD0BE] bg-white px-4 py-2 text-xs font-bold text-[#45363A]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = deletingSession.id;
                  const name = deletingSession.studentName;
                  onDeleteSession(id);
                  setDeletingSession(null);
                  setStatusNotice(`Deleted schedule for ${name}.`);
                }}
                className="rounded-lg bg-[#923D52] px-4 py-2 text-xs font-bold text-white hover:bg-[#7D3245]"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

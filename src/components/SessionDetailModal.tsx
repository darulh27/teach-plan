import { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Pencil,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import {
  CalendarSession,
  InstitutionProfile,
  MaterializedOccurrence,
} from '../types/schedule';
import {
  calculateDurationMinutes,
  calculateEndTime,
  findCalendarConflict,
  formatDisplayDate,
  formatDurationLabel,
  formatRecurrenceSummary,
  formatRupiah,
  parsePriceInput,
  resolveInstitutionColors,
} from '../utils/scheduleLogic';

interface SessionDetailModalProps {
  occurrence: MaterializedOccurrence;
  allSessions: CalendarSession[];
  institutions: InstitutionProfile[];
  onClose: () => void;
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

export function SessionDetailModal({
  occurrence,
  allSessions,
  institutions,
  onClose,
  onEditEntireSeries,
  onUpdateSingleOccurrence,
  onCancelSingleOccurrence,
  onDeleteSingleOccurrence,
  onDeleteEntireSeries,
}: SessionDetailModalProps) {
  const [mode, setMode] = useState<'view' | 'edit-single' | 'confirm-delete'>('view');

  const [singleStudent, setSingleStudent] = useState(occurrence.studentName);
  const [singleInstitution, setSingleInstitution] = useState(occurrence.institutionName);
  const [singleStart, setSingleStart] = useState(occurrence.startTime);
  const [singleEnd, setSingleEnd] = useState(occurrence.endTime);
  const [singlePrice, setSinglePrice] = useState(
    occurrence.price !== undefined ? String(occurrence.price) : '',
  );
  const [singleNotes, setSingleNotes] = useState(occurrence.notes ?? '');
  const [singleError, setSingleError] = useState<string | null>(null);

  const colors = resolveInstitutionColors(occurrence.institutionName, institutions);
  const isRecurring = occurrence.sessionType === 'recurring';

  const handleSaveSingle = () => {
    setSingleError(null);
    if (!singleStudent.trim() || !singleInstitution.trim()) {
      setSingleError('Student and institution names are required.');
      return;
    }
    const duration = calculateDurationMinutes(singleStart, singleEnd);
    if (duration < 15) {
      setSingleError('End time must be at least 15 minutes after start time.');
      return;
    }
    const parsedPrice = singlePrice.trim() ? parsePriceInput(singlePrice) : undefined;
    if (singlePrice.trim() && (parsedPrice === undefined || parsedPrice < 0)) {
      setSingleError('Enter a valid non-negative teaching fee.');
      return;
    }

    // Conflict check for this single occurrence against all other sessions (excluding same sessionId on same date)
    const candidateRule: CalendarSession = {
      ...occurrence.sourceSession,
      sessionType: 'one-time',
      date: occurrence.date,
      startTime: singleStart,
      endTime: singleEnd,
      durationMinutes: duration,
      studentName: singleStudent.trim(),
      institutionName: singleInstitution.trim(),
      isActive: true,
      isCancelled: false,
    };

    const otherSessions = allSessions.map((s) => {
      if (s.id !== occurrence.sessionId) return s;
      // Exclude current occurrence date from self when checking overlap on the same day
      return {
        ...s,
        excludedDates: [...(s.excludedDates ?? []), occurrence.date],
      };
    });

    const conflict = findCalendarConflict(candidateRule, otherSessions, {
      singleOccurrenceDate: occurrence.date,
    });
    if (conflict.hasConflict) {
      setSingleError(`${conflict.title} ${conflict.message}`);
      return;
    }

    onUpdateSingleOccurrence(occurrence.sessionId, occurrence.date, {
      studentName: singleStudent.trim(),
      institutionName: singleInstitution.trim(),
      startTime: singleStart,
      endTime: singleEnd,
      durationMinutes: duration,
      price: parsedPrice,
      notes: singleNotes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-detail-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#45363A]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E6D9C8] bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E6D9C8] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#897A76]">
              <span
                style={{ backgroundColor: colors.swatchHex }}
                className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                aria-hidden="true"
              />
              <span className="font-semibold text-[#45363A]">{occurrence.institutionName}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                {isRecurring ? (
                  <>
                    <Repeat className="h-3 w-3 text-[#405C48]" aria-hidden="true" />
                    <span className="text-[#405C48] font-semibold">Recurring</span>
                  </>
                ) : (
                  <span>One-Time Session</span>
                )}
              </span>
            </div>
            <h2
              id="session-detail-title"
              className="font-display text-2xl text-[#45363A]"
            >
              {occurrence.studentName}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close session details"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#897A76] transition-colors hover:bg-[#F0D9D7]/60 hover:text-[#923D52]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {mode === 'view' && (
          <>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-2 text-[#897A76]">
                  <Calendar className="h-4 w-4 text-[#C4A36A]" aria-hidden="true" />
                  <span>Date</span>
                </dt>
                <dd className="font-semibold text-[#45363A] tabular-nums">
                  {formatDisplayDate(occurrence.date)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-2 text-[#897A76]">
                  <Clock className="h-4 w-4 text-[#C4A36A]" aria-hidden="true" />
                  <span>Time & Duration</span>
                </dt>
                <dd className="font-semibold text-[#45363A] tabular-nums">
                  {occurrence.startTime} – {occurrence.endTime} ({formatDurationLabel(occurrence.durationMinutes)})
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#897A76]">Schedule Pattern</dt>
                <dd className="text-right text-xs font-semibold text-[#405C48]">
                  {formatRecurrenceSummary(occurrence.sourceSession)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#897A76]">Teaching Fee</dt>
                <dd className="font-bold text-[#923D52] tabular-nums">
                  {occurrence.price !== undefined ? formatRupiah(occurrence.price) : '—'}
                </dd>
              </div>

              {occurrence.notes && (
                <div className="border-t border-[#E6D9C8] pt-3">
                  <dt className="text-xs font-semibold text-[#897A76]">Notes</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-[#45363A]">
                    {occurrence.notes}
                  </dd>
                </div>
              )}
            </dl>

            {/* Actions */}
            <div className="mt-6 space-y-2.5 border-t border-[#E6D9C8] pt-4">
              {isRecurring ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setMode('edit-single')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DDD0BE] bg-[#FAF8F6] px-3.5 py-2 text-xs font-bold text-[#45363A] transition-colors hover:border-[#923D52]/50 hover:text-[#923D52]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit This Date Only</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditEntireSeries(occurrence.sessionId);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#923D52] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#7D3245]"
                  >
                    <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Entire Series</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditEntireSeries(occurrence.sessionId);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#923D52] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#7D3245]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Session</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setMode('confirm-delete')}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#923D52] transition-colors hover:bg-[#F0D9D7]/70"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isRecurring ? 'Cancel / Delete...' : 'Delete Session'}</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#DDD0BE] bg-white px-4 py-1.5 text-xs font-semibold text-[#45363A] hover:bg-[#FAF8F6]"
                >
                  Close
                </button>
              </div>
            </div>
          </>
        )}

        {mode === 'edit-single' && (
          <div className="mt-4 space-y-4">
            <p className="text-xs text-[#897A76]">
              Editing only the occurrence on{' '}
              <strong className="text-[#45363A]">{formatDisplayDate(occurrence.date)}</strong>.
              Other dates in this recurring series stay unchanged.
            </p>

            {singleError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#D99AA5] bg-[#F0D9D7]/60 p-3 text-xs text-[#923D52]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{singleError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#45363A]">Student Name</label>
                <input
                  type="text"
                  value={singleStudent}
                  onChange={(e) => setSingleStudent(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm text-[#45363A] focus:border-[#923D52] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#45363A]">Institution</label>
                <input
                  type="text"
                  value={singleInstitution}
                  onChange={(e) => setSingleInstitution(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm text-[#45363A] focus:border-[#923D52] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#45363A]">Start Time</label>
                <input
                  type="time"
                  value={singleStart}
                  onChange={(e) => {
                    const dur = calculateDurationMinutes(singleStart, singleEnd);
                    setSingleStart(e.target.value);
                    if (dur >= 15) setSingleEnd(calculateEndTime(e.target.value, dur));
                  }}
                  className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm tabular-nums text-[#45363A] focus:border-[#923D52] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#45363A]">End Time</label>
                <input
                  type="time"
                  value={singleEnd}
                  onChange={(e) => setSingleEnd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm tabular-nums text-[#45363A] focus:border-[#923D52] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#45363A]">
                Teaching Fee (Rp, optional)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={singlePrice}
                onChange={(e) => setSinglePrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm tabular-nums text-[#45363A] focus:border-[#923D52] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#45363A]">Notes</label>
              <textarea
                rows={2}
                value={singleNotes}
                onChange={(e) => setSingleNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm text-[#45363A] focus:border-[#923D52] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E6D9C8] pt-3">
              <button
                type="button"
                onClick={() => setMode('view')}
                className="rounded-lg border border-[#DDD0BE] bg-white px-3.5 py-2 text-xs font-semibold text-[#45363A]"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleSaveSingle}
                className="rounded-lg bg-[#923D52] px-4 py-2 text-xs font-bold text-white hover:bg-[#7D3245]"
              >
                Save This Date
              </button>
            </div>
          </div>
        )}

        {mode === 'confirm-delete' && (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-[#45363A]">
              {isRecurring
                ? `Choose whether to remove only the session on ${formatDisplayDate(occurrence.date)} or delete the entire recurring series for ${occurrence.studentName}.`
                : `Are you sure you want to delete this session with ${occurrence.studentName} on ${formatDisplayDate(occurrence.date)}?`}
            </p>

            <div className="flex flex-col gap-2">
              {isRecurring && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onCancelSingleOccurrence(occurrence.sessionId, occurrence.date);
                      onClose();
                    }}
                    className="w-full rounded-lg border border-[#DDD0BE] bg-[#FAF8F6] px-4 py-2.5 text-left text-xs font-bold text-[#45363A] hover:border-[#923D52]/50 hover:text-[#923D52]"
                  >
                    Mark Only This Date as Cancelled (Keep in History)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteSingleOccurrence(occurrence.sessionId, occurrence.date);
                      onClose();
                    }}
                    className="w-full rounded-lg border border-[#E3C0BD] bg-[#F0D9D7]/60 px-4 py-2.5 text-left text-xs font-bold text-[#923D52] hover:bg-[#F0D9D7]"
                  >
                    Remove Only This Occurrence
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onDeleteEntireSeries(occurrence.sessionId);
                  onClose();
                }}
                className="w-full rounded-lg bg-[#923D52] px-4 py-2.5 text-left text-xs font-bold text-white hover:bg-[#7D3245]"
              >
                {isRecurring ? 'Delete Entire Recurring Series' : 'Yes, Delete Session'}
              </button>
            </div>

            <div className="flex justify-end border-t border-[#E6D9C8] pt-3">
              <button
                type="button"
                onClick={() => setMode('view')}
                className="rounded-lg border border-[#DDD0BE] bg-white px-4 py-1.5 text-xs font-semibold text-[#45363A]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

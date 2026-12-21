import { useEffect, useRef } from 'react';
import { AlertTriangle, Calendar, Clock, Repeat, User, X } from 'lucide-react';
import { ConflictCheckResult } from '../types/schedule';
import { formatDisplayDate, formatDurationLabel } from '../utils/scheduleLogic';

interface ConflictModalProps {
  conflict: ConflictCheckResult;
  attemptedContext?: string;
  primaryLabel?: string;
  onClose: () => void;
  testId?: string;
}

export function ConflictModal({
  conflict,
  attemptedContext,
  primaryLabel = 'Kembali ke Form',
  onClose,
  testId = 'conflict-modal',
}: ConflictModalProps) {
  const primaryBtnRef = useRef<HTMLButtonElement | null>(null);
  const occ = conflict.conflictingOccurrence;

  useEffect(() => {
    primaryBtnRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!occ) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-modal-title"
      data-testid={testId}
      className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-[#233044]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="om-card w-full max-w-md rounded-3xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF0F3] text-[#C9364C]">
              <AlertTriangle className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <p className="text-xs font-extrabold text-[#C9364C]">Peringatan Jadwal</p>
              <h2
                id="conflict-modal-title"
                className="font-display text-xl font-semibold leading-tight text-[#233044]"
              >
                {conflict.title || 'Jadwal Bentrok Terdeteksi!'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            aria-label="Tutup popup"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#64748B] transition-colors hover:bg-[#F2F7FC] hover:text-[#233044]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Context & Message */}
        <div className="space-y-1.5 text-sm text-[#233044]">
          {attemptedContext && (
            <p className="text-xs font-bold text-[#64748B]">{attemptedContext}</p>
          )}
          <p className="font-semibold leading-relaxed">{conflict.message}</p>
        </div>

        {/* Conflicting Session Details */}
        <div className="space-y-2.5 rounded-2xl border border-[#F5B0BC]/80 bg-[#FFF0F3]/60 p-4 text-xs text-[#233044]">
          <div className="flex items-start gap-2.5">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-[#C9364C]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#64748B]">Siswa / Sesi Terjadwal</p>
              <p className="font-extrabold text-[#233044]">{occ.studentName}</p>
              <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#64748B]">
                <span>{occ.institutionName}</span>
                <span aria-hidden="true">·</span>
                {occ.sessionType === 'recurring' ? (
                  <span className="inline-flex items-center gap-1 text-[#2B6A4E]">
                    <Repeat className="h-3 w-3" aria-hidden="true" />
                    Sesi Rutin
                  </span>
                ) : (
                  <span>Sesi Sekali</span>
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 border-t border-[#F5B0BC]/50 pt-2.5 sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#C9364C]" aria-hidden="true" />
              <span className="font-bold tabular-nums">{formatDisplayDate(occ.date)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#C9364C]" aria-hidden="true" />
              <span className="font-bold tabular-nums">
                {occ.startTime} – {occ.endTime} ({formatDurationLabel(occ.durationMinutes)})
              </span>
            </div>
          </div>
        </div>

        <p className="text-xs font-medium text-[#64748B]">
          Jadwal belum disimpan atau diaktifkan. Sesuaikan tanggal, hari, atau jam terlebih dahulu.
        </p>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E4EDF7] pt-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#DCE8F5] bg-white px-5 py-2.5 text-xs font-extrabold text-[#233044] transition-colors hover:bg-[#F2F7FC]"
          >
            Tutup
          </button>
          <button
            ref={primaryBtnRef}
            type="button"
            onClick={onClose}
            className="om-btn-primary rounded-full px-5 py-2.5 text-xs font-extrabold text-white transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#229EF2]"
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

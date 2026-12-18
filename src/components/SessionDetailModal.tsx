import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarPlus,
  Clock,
  Pencil,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import type { OccurrenceActionResult } from '../App';
import { InstitutionProfile, MaterializedOccurrence } from '../types/schedule';
import {
  calculateDurationMinutes,
  calculateEndTime,
  formatDisplayDate,
  formatDurationLabel,
  formatRecurrenceSummary,
  formatRupiah,
  parsePriceInput,
  resolveInstitutionColors,
} from '../utils/scheduleLogic';

interface SessionDetailModalProps {
  occurrence: MaterializedOccurrence;
  institutions: InstitutionProfile[];
  onClose: () => void;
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

export function SessionDetailModal({
  occurrence,
  institutions,
  onClose,
  onEditEntireSeries,
  onUpdateOrMoveSingleOccurrence,
  onCancelSingleOccurrence,
  onDeleteSingleOccurrence,
  onDeleteEntireSeries,
}: SessionDetailModalProps) {
  const [mode, setMode] = useState<'view' | 'edit-single' | 'confirm-delete'>('view');

  const [singleDate, setSingleDate] = useState(occurrence.date);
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
  const isExtraOrMoved =
    occurrence.occurrenceKind === 'extra' || occurrence.occurrenceKind === 'moved';

  const handleSaveSingle = () => {
    setSingleError(null);
    if (!singleStudent.trim() || !singleInstitution.trim()) {
      setSingleError('Nama siswa dan lembaga wajib diisi.');
      return;
    }
    const duration = calculateDurationMinutes(singleStart, singleEnd);
    if (duration < 15) {
      setSingleError('Jam selesai harus minimal 15 menit setelah jam mulai.');
      return;
    }
    const parsedPrice = singlePrice.trim() ? parsePriceInput(singlePrice) : undefined;
    if (singlePrice.trim() && (parsedPrice === undefined || parsedPrice < 0)) {
      setSingleError('Masukkan tarif mengajar yang valid.');
      return;
    }

    const result = onUpdateOrMoveSingleOccurrence(occurrence.sessionId, occurrence.date, {
      date: singleDate,
      studentName: singleStudent.trim(),
      institutionName: singleInstitution.trim(),
      startTime: singleStart,
      endTime: singleEnd,
      price: parsedPrice,
      notes: singleNotes.trim() || undefined,
    });

    if (!result.ok) {
      setSingleError(
        `${result.errorTitle ?? 'Gagal menyimpan'}: ${result.errorMessage ?? ''}`.trim(),
      );
      return;
    }

    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-detail-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#292626]/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#C8BBAA] bg-[#FFFDF8] p-6 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#C8BBAA] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#625C58]">
              <span
                style={{ backgroundColor: colors.swatchHex }}
                className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                aria-hidden="true"
              />
              <span className="font-semibold text-[#292626]">{occurrence.institutionName}</span>
              <span aria-hidden="true">·</span>
              {occurrence.occurrenceKind === 'extra' ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#FAF0D2] border border-[#E0AD42] px-1.5 py-0.5 font-semibold text-[#6B4907]">
                  <CalendarPlus className="h-3 w-3" aria-hidden="true" />
                  Tanggal Tambahan
                </span>
              ) : occurrence.occurrenceKind === 'moved' ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#FAF0D2] border border-[#E0AD42] px-1.5 py-0.5 font-semibold text-[#6B4907]">
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  Dipindah
                </span>
              ) : isRecurring ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[#315C46]">
                  <Repeat className="h-3 w-3" aria-hidden="true" />
                  Sesi Rutin
                </span>
              ) : (
                <span className="font-semibold text-[#8F2945]">Sesi Sekali</span>
              )}
            </div>
            <h2
              id="session-detail-title"
              className="text-2xl font-bold tracking-tight text-[#292626]"
            >
              {occurrence.studentName}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Tutup detail sesi"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#625C58] transition-colors hover:bg-[#F7E2E7] hover:text-[#8F2945]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {mode === 'view' && (
          <>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-2 font-medium text-[#625C58]">
                  <Calendar className="h-4 w-4 text-[#8F2945]" aria-hidden="true" />
                  <span>Tanggal</span>
                </dt>
                <dd className="text-right font-semibold text-[#292626] tabular-nums">
                  {formatDisplayDate(occurrence.date)}
                  {occurrence.movedFromDate && (
                    <span className="block text-xs font-medium text-[#625C58]">
                      Dipindah dari {formatDisplayDate(occurrence.movedFromDate)}
                    </span>
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-2 font-medium text-[#625C58]">
                  <Clock className="h-4 w-4 text-[#315C46]" aria-hidden="true" />
                  <span>Jam & Durasi</span>
                </dt>
                <dd className="font-semibold text-[#292626] tabular-nums">
                  {occurrence.startTime} – {occurrence.endTime} (
                  {formatDurationLabel(occurrence.durationMinutes)})
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="font-medium text-[#625C58]">Pola Jadwal</dt>
                <dd className="text-right text-xs font-semibold text-[#315C46]">
                  {formatRecurrenceSummary(occurrence.sourceSession)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="font-medium text-[#625C58]">Tarif Mengajar</dt>
                <dd className="font-bold text-[#8F2945] tabular-nums">
                  {occurrence.price !== undefined ? formatRupiah(occurrence.price) : '—'}
                </dd>
              </div>

              {occurrence.notes && (
                <div className="border-t border-[#C8BBAA] pt-3">
                  <dt className="text-xs font-medium text-[#625C58]">Catatan</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-[#292626]">
                    {occurrence.notes}
                  </dd>
                </div>
              )}
            </dl>

            {/* Actions */}
            <div className="mt-6 space-y-2.5 border-t border-[#C8BBAA] pt-4">
              {isRecurring ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setMode('edit-single')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#C8BBAA] bg-[#F4EFE6] px-3.5 py-2 text-xs font-semibold text-[#292626] transition-colors hover:border-[#8F2945] hover:text-[#8F2945]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit / Pindah Tanggal Ini</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditEntireSeries(occurrence.sessionId);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#8F2945] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#762038]"
                  >
                    <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Seluruh Seri</span>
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
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#8F2945] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#762038]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Sesi</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setMode('confirm-delete')}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#8F2945] transition-colors hover:bg-[#F7E2E7]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isRecurring ? 'Batalkan / Hapus...' : 'Hapus Sesi'}</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#C8BBAA] bg-[#FFFDF8] px-4 py-1.5 text-xs font-semibold text-[#292626] hover:bg-[#F4EFE6]"
                >
                  Tutup
                </button>
              </div>
            </div>
          </>
        )}

        {mode === 'edit-single' && (
          <div className="mt-4 space-y-4">
            <p className="text-xs text-[#625C58]">
              Ubah tanggal (pindahkan) atau jam khusus untuk pertemuan{' '}
              <strong className="text-[#292626]">{formatDisplayDate(occurrence.date)}</strong>.
              Pola jadwal rutin lainnya tetap terjaga.
            </p>

            {singleError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#C65D78] bg-[#F7E2E7] p-3 text-xs font-medium text-[#6E1B31]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{singleError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#292626]">
                Tanggal Pertemuan
              </label>
              <input
                type="date"
                value={singleDate}
                onChange={(e) => {
                  setSingleDate(e.target.value);
                  setSingleError(null);
                }}
                className="mt-1 w-full rounded-lg border border-[#C8BBAA] bg-white px-3 py-2 text-sm tabular-nums text-[#292626] focus:border-[#8F2945] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#292626]">Nama Siswa</label>
                <input
                  type="text"
                  value={singleStudent}
                  onChange={(e) => setSingleStudent(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#C8BBAA] bg-white px-3 py-2 text-sm text-[#292626] focus:border-[#8F2945] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#292626]">Lembaga</label>
                <input
                  type="text"
                  value={singleInstitution}
                  onChange={(e) => setSingleInstitution(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#C8BBAA] bg-white px-3 py-2 text-sm text-[#292626] focus:border-[#8F2945] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#292626]">Jam Mulai</label>
                <input
                  type="time"
                  value={singleStart}
                  onChange={(e) => {
                    const dur = calculateDurationMinutes(singleStart, singleEnd);
                    setSingleStart(e.target.value);
                    if (dur >= 15) setSingleEnd(calculateEndTime(e.target.value, dur));
                    setSingleError(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#C8BBAA] bg-white px-3 py-2 text-sm tabular-nums text-[#292626] focus:border-[#8F2945] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#292626]">Jam Selesai</label>
                <input
                  type="time"
                  value={singleEnd}
                  onChange={(e) => {
                    setSingleEnd(e.target.value);
                    setSingleError(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#C8BBAA] bg-white px-3 py-2 text-sm tabular-nums text-[#292626] focus:border-[#8F2945] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#292626]">
                Tarif Mengajar (Rp, opsional)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={singlePrice}
                onChange={(e) => setSinglePrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C8BBAA] bg-white px-3 py-2 text-sm tabular-nums text-[#292626] focus:border-[#8F2945] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#292626]">Catatan</label>
              <textarea
                rows={2}
                value={singleNotes}
                onChange={(e) => setSingleNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C8BBAA] bg-white px-3 py-2 text-sm text-[#292626] focus:border-[#8F2945] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#C8BBAA] pt-3">
              <button
                type="button"
                onClick={() => setMode('view')}
                className="rounded-lg border border-[#C8BBAA] bg-[#FFFDF8] px-3.5 py-2 text-xs font-semibold text-[#292626]"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={handleSaveSingle}
                className="rounded-lg bg-[#8F2945] px-4 py-2 text-xs font-semibold text-white hover:bg-[#762038]"
              >
                {singleDate !== occurrence.date ? 'Pindahkan Tanggal Ini' : 'Simpan Tanggal Ini'}
              </button>
            </div>
          </div>
        )}

        {mode === 'confirm-delete' && (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-[#292626]">
              {isRecurring
                ? `Pilih apakah ingin membatalkan atau menghapus sesi pada ${formatDisplayDate(occurrence.date)} saja, atau menghapus seluruh jadwal rutin untuk ${occurrence.studentName}.`
                : `Apakah Anda yakin ingin menghapus sesi dengan ${occurrence.studentName} pada ${formatDisplayDate(occurrence.date)}?`}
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
                    className="w-full rounded-lg border border-[#C8BBAA] bg-[#F4EFE6] px-4 py-2.5 text-left text-xs font-semibold text-[#292626] hover:border-[#8F2945] hover:text-[#8F2945]"
                  >
                    Batalkan Tanggal Ini Saja (Dapat Dipulihkan di Kelola Jadwal)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteSingleOccurrence(occurrence.sessionId, occurrence.date);
                      onClose();
                    }}
                    className="w-full rounded-lg border border-[#C65D78] bg-[#F7E2E7] px-4 py-2.5 text-left text-xs font-semibold text-[#8F2945] hover:bg-[#f2d0d8]"
                  >
                    {isExtraOrMoved
                      ? 'Hapus Tanggal Tambahan/Pindahan Ini'
                      : 'Hapus Permanen Tanggal Ini Saja'}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onDeleteEntireSeries(occurrence.sessionId);
                  onClose();
                }}
                className="w-full rounded-lg bg-[#8F2945] px-4 py-2.5 text-left text-xs font-semibold text-white hover:bg-[#762038]"
              >
                {isRecurring ? 'Hapus Seluruh Seri Rutin' : 'Ya, Hapus Sesi'}
              </button>
            </div>

            <div className="flex justify-end border-t border-[#C8BBAA] pt-3">
              <button
                type="button"
                onClick={() => setMode('view')}
                className="rounded-lg border border-[#C8BBAA] bg-[#FFFDF8] px-4 py-1.5 text-xs font-semibold text-[#292626]"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

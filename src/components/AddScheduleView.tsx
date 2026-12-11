import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Trash2,
} from 'lucide-react';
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
  createSessionFromDraft,
  detectDurationPreset,
  findScheduleConflict,
  formatDurationLabel,
  formatRupiah,
  normalizeInstitutionKey,
  parsePriceInput,
  sortSessionsChronologically,
  validateSessionInput,
} from '../utils/scheduleLogic';

interface AddScheduleViewProps {
  savedSessions: TeachingSession[];
  draftSessions: TeachingSession[];
  onAddDraft: (session: TeachingSession) => void;
  onRemoveDraft: (id: string) => void;
  onConvertSchedule: () => void;
}

export function AddScheduleView({
  savedSessions,
  draftSessions,
  onAddDraft,
  onRemoveDraft,
  onConvertSchedule,
}: AddScheduleViewProps) {
  const [studentName, setStudentName] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [durationPreset, setDurationPreset] = useState<DurationPreset>('90');
  const [customMinutes, setCustomMinutes] = useState('45');
  const [day, setDay] = useState<DayOfWeek>('Senin');
  const [startTime, setStartTime] = useState('15:00');
  const [endTime, setEndTime] = useState('16:30');
  const [priceInput, setPriceInput] = useState('');
  const [notes, setNotes] = useState('');

  const [validationErrors, setValidationErrors] = useState<ValidationResult['errors']>({});
  const [conflictAlert, setConflictAlert] = useState<
    (ConflictCheckResult & { sourceLabel: string }) | null
  >(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const allExistingSessions = useMemo(
    () => [...savedSessions, ...draftSessions],
    [savedSessions, draftSessions],
  );

  const institutionSuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const s of allExistingSessions) {
      if (s.institutionName.trim()) {
        names.add(s.institutionName.trim());
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [allExistingSessions]);

  const sortedDrafts = useMemo(
    () => sortSessionsChronologically(draftSessions),
    [draftSessions],
  );

  const draftColorMap = useMemo(
    () => buildInstitutionColorMap([...savedSessions, ...draftSessions]),
    [savedSessions, draftSessions],
  );

  const computedDuration = useMemo(
    () => calculateDurationMinutes(startTime, endTime),
    [startTime, endTime],
  );

  const parsedPricePreview = useMemo(() => {
    const trimmed = priceInput.trim();
    if (!trimmed) return undefined;
    return parsePriceInput(trimmed);
  }, [priceInput]);

  const handleSelectDuration = (preset: DurationPreset) => {
    setDurationPreset(preset);
    setConflictAlert(null);
    setSuccessMessage(null);
    if (preset === 'custom') {
      const parsed = Number(customMinutes);
      if (Number.isFinite(parsed) && parsed >= 15) {
        setEndTime(calculateEndTime(startTime, parsed));
      }
      return;
    }
    const mins = Number(preset);
    setEndTime(calculateEndTime(startTime, mins));
    setValidationErrors((prev) => ({ ...prev, endTime: undefined }));
  };

  const handleCustomMinutesChange = (val: string) => {
    setCustomMinutes(val);
    setConflictAlert(null);
    setSuccessMessage(null);
    const parsed = Number(val);
    if (Number.isFinite(parsed) && parsed >= 15 && parsed <= 720) {
      setEndTime(calculateEndTime(startTime, parsed));
      setValidationErrors((prev) => ({ ...prev, endTime: undefined }));
    }
  };

  const handleStartTimeChange = (newStart: string) => {
    setStartTime(newStart);
    setConflictAlert(null);
    setSuccessMessage(null);
    const activeMinutes =
      durationPreset === 'custom'
        ? Math.max(15, Number(customMinutes) || computedDuration || 60)
        : Number(durationPreset);
    setEndTime(calculateEndTime(newStart, activeMinutes));
    setValidationErrors((prev) => ({ ...prev, startTime: undefined, endTime: undefined }));
  };

  const handleEndTimeChange = (newEnd: string) => {
    setEndTime(newEnd);
    setConflictAlert(null);
    setSuccessMessage(null);
    const diff = calculateDurationMinutes(startTime, newEnd);
    if (diff > 0) {
      const matched = detectDurationPreset(diff);
      setDurationPreset(matched);
      if (matched === 'custom') {
        setCustomMinutes(String(diff));
      }
    } else {
      setDurationPreset('custom');
    }
    setValidationErrors((prev) => ({ ...prev, endTime: undefined }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setConflictAlert(null);

    const trimmedPrice = priceInput.trim();
    const parsedPrice =
      trimmedPrice === '' ? undefined : (parsePriceInput(trimmedPrice) ?? NaN);

    const draftInput = {
      studentName,
      institutionName,
      day,
      startTime,
      endTime,
      price: parsedPrice,
      notes,
    };

    const validation = validateSessionInput(draftInput);
    if (!validation.valid) {
      setValidationErrors(validation.errors);
      return;
    }
    setValidationErrors({});

    // Check conflict against saved sessions first, then temporary draft list
    const savedConflict = findScheduleConflict(
      { day, startTime, endTime },
      savedSessions,
    );
    if (savedConflict.hasConflict) {
      setConflictAlert({
        ...savedConflict,
        sourceLabel: 'Jadwal Tersimpan',
      });
      return;
    }

    const draftConflict = findScheduleConflict(
      { day, startTime, endTime },
      draftSessions,
    );
    if (draftConflict.hasConflict) {
      setConflictAlert({
        ...draftConflict,
        sourceLabel: 'Daftar Jadwal Sementara',
      });
      return;
    }

    const newSession = createSessionFromDraft(draftInput);
    onAddDraft(newSession);
    setSuccessMessage(
      `Jadwal berhasil ditambahkan ke daftar sementara (${newSession.studentName} · ${newSession.day} ${newSession.startTime}–${newSession.endTime}).`,
    );

    // Clear student, price, and notes for fast next entry
    setStudentName('');
    setPriceInput('');
    setNotes('');
  };

  const durationOptions: Array<{ value: DurationPreset; label: string }> = [
    { value: '60', label: '1 jam' },
    { value: '90', label: '1,5 jam' },
    { value: '120', label: '2 jam' },
    { value: 'custom', label: 'Custom' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
          Input Jadwal Mengajar
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Tambahkan sesi ke daftar sementara, lalu klik Convert Schedule untuk menyusun jadwal
          mingguan 16:9.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Schedule Input Form */}
        <section
          aria-label="Form input jadwal mengajar"
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Conflict Warning Alert */}
            {conflictAlert?.hasConflict && conflictAlert.conflictingSession && (
              <div
                role="alert"
                data-testid="conflict-alert"
                className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-950"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 text-red-600 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-sm font-semibold text-red-900">
                      {conflictAlert.message}
                    </p>
                    <div className="rounded-md border border-red-200 bg-white px-3 py-2 text-xs text-slate-800">
                      <p className="font-semibold text-red-800">
                        Jadwal yang bertabrakan ({conflictAlert.sourceLabel}):
                      </p>
                      <p className="mt-1 font-medium">
                        {conflictAlert.conflictingSession.studentName} ·{' '}
                        {conflictAlert.conflictingSession.institutionName}
                      </p>
                      <p className="mt-0.5 font-mono tabular-nums text-slate-600">
                        {conflictAlert.conflictingSession.day},{' '}
                        {conflictAlert.conflictingSession.startTime} –{' '}
                        {conflictAlert.conflictingSession.endTime} (
                        {formatDurationLabel(conflictAlert.conflictingSession.durationMinutes)})
                      </p>
                    </div>
                    <p className="text-xs text-red-800">
                      Ubah hari atau jam mengajar terlebih dahulu sebelum menambahkan jadwal ini.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Success Banner */}
            {successMessage && (
              <div
                role="status"
                data-testid="add-success-alert"
                className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 text-emerald-600 shrink-0"
                  aria-hidden="true"
                />
                <span>{successMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Nama Siswa */}
              <div>
                <label
                  htmlFor="student-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Nama Siswa <span className="text-red-600">*</span>
                </label>
                <input
                  id="student-name"
                  type="text"
                  value={studentName}
                  onChange={(e) => {
                    setStudentName(e.target.value);
                    setValidationErrors((prev) => ({ ...prev, studentName: undefined }));
                  }}
                  placeholder="Contoh: Raka Pratama"
                  className={`mt-1.5 w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${
                    validationErrors.studentName
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-slate-300 focus:border-blue-700'
                  }`}
                />
                {validationErrors.studentName && (
                  <p className="mt-1 text-xs text-red-600">{validationErrors.studentName}</p>
                )}
              </div>

              {/* Nama Lembaga */}
              <div>
                <label
                  htmlFor="institution-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Nama Lembaga <span className="text-red-600">*</span>
                </label>
                <input
                  id="institution-name"
                  type="text"
                  list="institution-suggestions"
                  value={institutionName}
                  onChange={(e) => {
                    setInstitutionName(e.target.value);
                    setValidationErrors((prev) => ({ ...prev, institutionName: undefined }));
                  }}
                  placeholder="Contoh: Bintang Pelajar"
                  className={`mt-1.5 w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${
                    validationErrors.institutionName
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-slate-300 focus:border-blue-700'
                  }`}
                />
                <datalist id="institution-suggestions">
                  {institutionSuggestions.map((inst) => (
                    <option key={inst} value={inst} />
                  ))}
                </datalist>
                {validationErrors.institutionName && (
                  <p className="mt-1 text-xs text-red-600">{validationErrors.institutionName}</p>
                )}
              </div>
            </div>

            {/* Durasi Sesi */}
            <div>
              <span className="block text-xs font-semibold text-slate-700">Durasi Sesi</span>
              <div
                role="group"
                aria-label="Pilih durasi sesi"
                className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1 sm:grid-cols-4"
              >
                {durationOptions.map((opt) => {
                  const active = durationPreset === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelectDuration(opt.value)}
                      className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-blue-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {durationPreset === 'custom' && (
                <div className="mt-2.5 flex items-center gap-3">
                  <label
                    htmlFor="custom-duration-minutes"
                    className="text-xs font-medium text-slate-600 whitespace-nowrap"
                  >
                    Durasi (menit):
                  </label>
                  <input
                    id="custom-duration-minutes"
                    type="number"
                    min={15}
                    max={720}
                    step={5}
                    value={customMinutes}
                    onChange={(e) => handleCustomMinutesChange(e.target.value)}
                    className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                  <span className="text-xs text-slate-500">
                    atau edit Jam Selesai langsung
                  </span>
                </div>
              )}
            </div>

            {/* Hari, Jam Mulai, Jam Selesai */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="session-day" className="block text-xs font-semibold text-slate-700">
                  Hari <span className="text-red-600">*</span>
                </label>
                <select
                  id="session-day"
                  value={day}
                  onChange={(e) => {
                    setDay(e.target.value as DayOfWeek);
                    setConflictAlert(null);
                    setSuccessMessage(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="start-time" className="block text-xs font-semibold text-slate-700">
                  Jam Mulai <span className="text-red-600">*</span>
                </label>
                <input
                  id="start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                  className={`mt-1.5 w-full rounded-lg border px-3 py-2.5 font-mono text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${
                    validationErrors.startTime
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-slate-300 focus:border-blue-700'
                  }`}
                />
                {validationErrors.startTime && (
                  <p className="mt-1 text-xs text-red-600">{validationErrors.startTime}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="end-time" className="block text-xs font-semibold text-slate-700">
                    Jam Selesai <span className="text-red-600">*</span>
                  </label>
                  {computedDuration > 0 && (
                    <span className="font-mono text-[11px] tabular-nums text-slate-500">
                      {formatDurationLabel(computedDuration)}
                    </span>
                  )}
                </div>
                <input
                  id="end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => handleEndTimeChange(e.target.value)}
                  className={`mt-1.5 w-full rounded-lg border px-3 py-2.5 font-mono text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${
                    validationErrors.endTime
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-slate-300 focus:border-blue-700'
                  }`}
                />
                {validationErrors.endTime && (
                  <p className="mt-1 text-xs text-red-600">{validationErrors.endTime}</p>
                )}
              </div>
            </div>

            {/* Harga per Sesi (Opsional) */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="session-price" className="block text-xs font-semibold text-slate-700">
                  Harga per Sesi <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                {parsedPricePreview !== undefined && parsedPricePreview >= 0 && (
                  <span
                    data-testid="price-preview"
                    className="font-mono text-xs font-medium tabular-nums text-blue-900"
                  >
                    {formatRupiah(parsedPricePreview)}
                  </span>
                )}
              </div>
              <div className="relative mt-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-medium text-slate-400"
                >
                  Rp
                </span>
                <input
                  id="session-price"
                  type="text"
                  inputMode="numeric"
                  value={priceInput}
                  onChange={(e) => {
                    setPriceInput(e.target.value);
                    setValidationErrors((prev) => ({ ...prev, price: undefined }));
                  }}
                  placeholder="Contoh: 150000"
                  className={`w-full rounded-lg border py-2.5 pl-10 pr-3.5 font-mono text-sm tabular-nums text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${
                    validationErrors.price
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-slate-300 focus:border-blue-700'
                  }`}
                />
              </div>
              {validationErrors.price && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.price}</p>
              )}
            </div>

            {/* Catatan (Opsional) */}
            <div>
              <label htmlFor="session-notes" className="block text-xs font-semibold text-slate-700">
                Catatan <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <textarea
                id="session-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Matematika Kelas 9 · Fokus latihan soal ujian"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="flex items-center justify-end border-t border-slate-100 pt-4">
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <span>+ Tambah Jadwal</span>
              </button>
            </div>
          </form>
        </section>

        {/* Right Column: Temporary Staging Queue & Convert Schedule CTA */}
        <section
          aria-label="Daftar jadwal sementara"
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Daftar Jadwal Sementara
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                <span className="font-mono tabular-nums font-semibold text-slate-700">
                  {draftSessions.length}
                </span>{' '}
                sesi siap dikonversi ke jadwal mingguan
              </p>
            </div>
          </div>

          {sortedDrafts.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-700">Daftar sementara masih kosong</p>
              <p className="mt-1 text-xs text-slate-500">
                Isi form di sebelah kiri lalu klik <strong>+ Tambah Jadwal</strong> untuk
                memasukkan sesi ke daftar ini.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {sortedDrafts.map((item) => {
                const instTheme = draftColorMap.get(
                  normalizeInstitutionKey(item.institutionName),
                )?.theme;
                return (
                  <li key={item.id} className="flex items-start justify-between gap-3 py-3.5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: instTheme?.swatch ?? '#1D4ED8' }}
                          className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                          aria-hidden="true"
                        />
                        <p className="truncate font-display text-sm font-bold text-slate-900">
                          {item.studentName}
                        </p>
                      </div>
                      <p className="text-xs text-slate-600">{item.institutionName}</p>
                      <p className="inline-flex flex-wrap items-center gap-1.5 font-mono text-xs tabular-nums text-slate-500">
                        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          {item.day}, {item.startTime}–{item.endTime} ·{' '}
                          {formatDurationLabel(item.durationMinutes)}
                        </span>
                        {item.price !== undefined && (
                          <span className="font-semibold text-slate-800">
                            · {formatRupiah(item.price)}
                          </span>
                        )}
                      </p>
                      {item.notes && (
                        <p className="text-xs text-slate-500 line-clamp-2">{item.notes}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveDraft(item.id)}
                      aria-label={`Hapus ${item.studentName} (${item.day} ${item.startTime}) dari daftar sementara`}
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={draftSessions.length === 0}
              onClick={onConvertSchedule}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <span>Convert Schedule</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="mt-2 text-center text-[11px] text-slate-500">
              Menyimpan permanen dan langsung menampilkan Weekly Timetable 16:9.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

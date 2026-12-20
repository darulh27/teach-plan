import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import giraffeMascot from '../assets/images/mascot_giraffe_routine_1797755735391.jpg';
import penguinMascot from '../assets/images/mascot_penguin_study_1797755733067.jpg';
import {
  CalendarSession,
  ConflictCheckResult,
  DAYS_OF_WEEK,
  DAY_SHORT_ID,
  DayOfWeek,
  DurationPreset,
  ExtraDateEntry,
  InstitutionProfile,
  SessionType,
  ValidationResult,
} from '../types/schedule';
import {
  calculateDurationMinutes,
  calculateEndTime,
  checkOccurrenceDateConflict,
  createCalendarSessionFromDraft,
  detectDurationPreset,
  findCalendarConflict,
  formatDisplayDate,
  formatDurationLabel,
  formatRupiah,
  getDayOfWeekFromDate,
  isValidDateString,
  isValidTimeString,
  parsePriceInput,
  resolveInstitutionColors,
  toLocalDateString,
  validateSessionInput,
} from '../utils/scheduleLogic';
import { BotanicalDivider } from './BotanicalMotifs';

const TUTOR_MOTIVATIONAL_QUOTES: string[] = [
  'Ngajar itu ibarat nyiram tanaman—yang penting rutin, bukan langsung banjir PR.',
  'Setiap murid yang bengong hari ini bisa jadi jenius minggu depan (atau ngantuk aja).',
  'Satu sesi selesai, satu langkah lebih dekat ke kopi santai sore ini.',
  'Kalau murid bilang "paham Kak", tes satu soal lagi biar hati tenang.',
  'Sabar adalah kunci, terutama pas murid lupa bawa buku padahal ada di meja.',
  'Jadwal boleh padat, yang penting dompet dan hati ikut hangat.',
  'Hari ini ngajar pakai senyum, besok bonus paham dari murid.',
  'Matematika memang bikin pusing, tapi saldo hasil ngajar selalu menyembuhkan.',
  'Tidak ada murid yang tidak bisa, cuma belum ketemu tutor sekeren kamu.',
  'Tarik napas, rapikan jadwal, dan pastikan spidol masih ada tintanya.',
];

function pickNextQuoteIndex(): number {
  const storageKey = 'lentera_tutor_quote_idx';
  try {
    const raw = window.localStorage.getItem(storageKey);
    const prev = raw !== null ? Number(raw) : -1;
    const next = Number.isFinite(prev) ? (prev + 1) % TUTOR_MOTIVATIONAL_QUOTES.length : 0;
    window.localStorage.setItem(storageKey, String(next));
    return next;
  } catch {
    return new Date().getDate() % TUTOR_MOTIVATIONAL_QUOTES.length;
  }
}

interface AddSessionViewProps {
  sessions: CalendarSession[];
  institutions: InstitutionProfile[];
  initialDate?: string;
  onSaveSession: (session: CalendarSession) => void;
  onGoToCalendar: (focusDate?: string) => void;
}

export function AddSessionView({
  sessions,
  institutions,
  initialDate,
  onSaveSession,
  onGoToCalendar,
}: AddSessionViewProps) {
  const defaultDate = initialDate || toLocalDateString();
  const [quoteIdx, setQuoteIdx] = useState<number>(() => pickNextQuoteIndex());

  const [studentName, setStudentName] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [sessionType, setSessionType] = useState<SessionType>('one-time');
  const [date, setDate] = useState(defaultDate);
  const [durationPreset, setDurationPreset] = useState<DurationPreset>('90');
  const [customMinutes, setCustomMinutes] = useState('45');
  const [startTime, setStartTime] = useState('15:00');
  const [endTime, setEndTime] = useState('16:30');

  // Recurrence settings
  const [daysOfWeek, setDaysOfWeek] = useState<DayOfWeek[]>(() => [
    getDayOfWeekFromDate(defaultDate),
  ]);
  const [intervalWeeks, setIntervalWeeks] = useState<number>(1);
  const [hasEndDate, setHasEndDate] = useState<boolean>(false);
  const [endDate, setEndDate] = useState<string>('');

  // Non-recurring additional custom dates
  const [extraDates, setExtraDates] = useState<ExtraDateEntry[]>([]);
  const [extraPickerOpen, setExtraPickerOpen] = useState(false);
  const [extraDateInput, setExtraDateInput] = useState(defaultDate);
  const [extraStartInput, setExtraStartInput] = useState('15:00');
  const [extraEndInput, setExtraEndInput] = useState('16:30');
  const [extraError, setExtraError] = useState<string | null>(null);

  const [priceInput, setPriceInput] = useState('');
  const [notes, setNotes] = useState('');

  const [validationErrors, setValidationErrors] = useState<ValidationResult['errors']>({});
  const [conflictAlert, setConflictAlert] = useState<ConflictCheckResult | null>(null);
  const [lastSavedSession, setLastSavedSession] = useState<CalendarSession | null>(null);

  const institutionSuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const inst of institutions) names.add(inst.name);
    for (const s of sessions) {
      if (s.institutionName.trim()) names.add(s.institutionName.trim());
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [institutions, sessions]);

  const computedDuration = useMemo(
    () => calculateDurationMinutes(startTime, endTime),
    [startTime, endTime],
  );

  const parsedPricePreview = useMemo(() => {
    const trimmed = priceInput.trim();
    if (!trimmed) return undefined;
    return parsePriceInput(trimmed);
  }, [priceInput]);

  const previewColors = useMemo(
    () => resolveInstitutionColors(institutionName || 'Les Privat', institutions),
    [institutionName, institutions],
  );

  const handleSelectDuration = (preset: DurationPreset) => {
    setDurationPreset(preset);
    setConflictAlert(null);
    setLastSavedSession(null);
    if (preset === 'custom') {
      const parsed = Number(customMinutes);
      if (Number.isFinite(parsed) && parsed >= 15) {
        setEndTime(calculateEndTime(startTime, parsed));
      }
      return;
    }
    setEndTime(calculateEndTime(startTime, Number(preset)));
    setValidationErrors((prev) => ({ ...prev, endTime: undefined }));
  };

  const handleCustomMinutesChange = (val: string) => {
    setCustomMinutes(val);
    setConflictAlert(null);
    const parsed = Number(val);
    if (Number.isFinite(parsed) && parsed >= 15 && parsed <= 720) {
      setEndTime(calculateEndTime(startTime, parsed));
      setValidationErrors((prev) => ({ ...prev, endTime: undefined }));
    }
  };

  const handleStartTimeChange = (newStart: string) => {
    setStartTime(newStart);
    setConflictAlert(null);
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

  const handleDateChange = (newDate: string) => {
    setDate(newDate);
    setConflictAlert(null);
    setValidationErrors((prev) => ({ ...prev, date: undefined }));
    if (newDate) {
      const dow = getDayOfWeekFromDate(newDate);
      if (daysOfWeek.length <= 1) {
        setDaysOfWeek([dow]);
      }
    }
  };

  const toggleDayOfWeek = (day: DayOfWeek) => {
    setConflictAlert(null);
    setValidationErrors((prev) => ({ ...prev, daysOfWeek: undefined }));
    setDaysOfWeek((prev) => {
      if (prev.includes(day)) {
        return prev.filter((d) => d !== day);
      }
      const next = [...prev, day];
      return DAYS_OF_WEEK.filter((d) => next.includes(d));
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLastSavedSession(null);
    setConflictAlert(null);

    const trimmedPrice = priceInput.trim();
    const parsedPrice =
      trimmedPrice === '' ? undefined : (parsePriceInput(trimmedPrice) ?? NaN);

    const draftInput = {
      studentName,
      institutionName,
      sessionType,
      date,
      startTime,
      endTime,
      daysOfWeek,
      intervalWeeks,
      hasEndDate,
      endDate: hasEndDate ? endDate : undefined,
      extraDates: sessionType === 'one-time' && extraDates.length > 0 ? extraDates : undefined,
      price: parsedPrice,
      notes,
    };

    const validation = validateSessionInput(draftInput);
    if (!validation.valid) {
      setValidationErrors(validation.errors);
      return;
    }
    setValidationErrors({});

    const candidateSession = createCalendarSessionFromDraft(draftInput);
    const conflict = findCalendarConflict(candidateSession, sessions);

    if (conflict.hasConflict) {
      setConflictAlert(conflict);
      return;
    }

    onSaveSession(candidateSession);
    setLastSavedSession(candidateSession);

    setStudentName('');
    setPriceInput('');
    setNotes('');
    setExtraDates([]);
    setExtraPickerOpen(false);
    setExtraError(null);
    setQuoteIdx((prev) => (prev + 1) % TUTOR_MOTIVATIONAL_QUOTES.length);
  };

  const durationOptions: Array<{ value: DurationPreset; label: string }> = [
    { value: '60', label: '1 jam' },
    { value: '90', label: '1,5 jam' },
    { value: '120', label: '2 jam' },
    { value: 'custom', label: 'Kustom' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#233044] sm:text-4xl text-balance">
            Tambah Sesi Mengajar
          </h1>
          <p
            data-testid="add-session-motivational-quote"
            className="mt-1 text-sm text-[#64748B]"
          >
            {TUTOR_MOTIVATIONAL_QUOTES[quoteIdx]}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Main Form */}
        <section
          aria-label="Formulir tambah sesi"
          className="om-card rounded-3xl p-5 sm:p-7 lg:col-span-8"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Conflict Warning Banner */}
            {conflictAlert?.hasConflict && conflictAlert.conflictingOccurrence && (
              <div
                role="alert"
                data-testid="conflict-alert"
                className="rounded-xl border border-[#F5B0BC] bg-[#FFF0F3] p-4 text-[#233044]"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 text-[#C9364C] shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-base font-bold text-[#C9364C]">{conflictAlert.title}</p>
                    <p className="text-sm font-semibold text-[#233044]">{conflictAlert.message}</p>
                    <div className="rounded-lg border border-[#F5B0BC]/60 bg-white px-3.5 py-2 text-xs text-[#233044]">
                      <span className="font-bold text-[#C9364C]">Lembaga Bentrok:</span>{' '}
                      {conflictAlert.conflictingOccurrence.institutionName} ·{' '}
                      {conflictAlert.conflictingOccurrence.sessionType === 'recurring'
                        ? 'Seri Rutin'
                        : 'Sesi Sekali'}
                    </div>
                    <p className="text-xs text-[#64748B]">
                      Sesuaikan tanggal, hari, atau rentang jam sebelum menyimpan sesi ini.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Success Banner */}
            {lastSavedSession && (
              <div
                role="status"
                data-testid="add-success-alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#315C46] bg-[#E0ECE5] px-4 py-3 text-sm text-[#1F4230]"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-bold">
                      Sesi tersimpan! {lastSavedSession.studentName} ({lastSavedSession.startTime}–
                      {lastSavedSession.endTime})
                    </p>
                    <p className="text-xs font-medium">
                      {lastSavedSession.sessionType === 'one-time'
                        ? `Sesi Sekali pada ${formatDisplayDate(lastSavedSession.date)}${
                            lastSavedSession.extraDates && lastSavedSession.extraDates.length > 0
                              ? ` (+${lastSavedSession.extraDates.length} jadwal tambahan)`
                              : ''
                          }`
                        : `Jadwal rutin mulai ${formatDisplayDate(lastSavedSession.date)}`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToCalendar(lastSavedSession.date)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#315C46] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#264836]"
                >
                  <span>Lihat di Kalender</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Compact top-right Sesi Rutin switch */}
            <div className="flex items-center justify-end gap-2.5">
              <span
                className={`text-xs font-semibold transition-colors ${
                  sessionType === 'recurring' ? 'text-[#315C46]' : 'text-[#64748B]'
                }`}
              >
                Sesi Rutin
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={sessionType === 'recurring'}
                aria-label="Sesi Rutin"
                data-testid="toggle-recurring-switch"
                onClick={() => {
                  setConflictAlert(null);
                  if (sessionType === 'recurring') {
                    setSessionType('one-time');
                  } else {
                    setSessionType('recurring');
                    if (daysOfWeek.length === 0 && date) {
                      setDaysOfWeek([getDayOfWeekFromDate(date)]);
                    }
                  }
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315C46] ${
                  sessionType === 'recurring'
                    ? 'border-[#315C46] bg-[#315C46]'
                    : 'border-[#DCE8F5] bg-[#C9D7E8]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                    sessionType === 'recurring' ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Student Name & Institution Name */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="student-name" className="block text-xs font-medium text-[#233044]">
                  Nama Siswa <span className="text-[#229EF2]">*</span>
                </label>
                <input
                  id="student-name"
                  type="text"
                  value={studentName}
                  onChange={(e) => {
                    setStudentName(e.target.value);
                    setValidationErrors((prev) => ({ ...prev, studentName: undefined }));
                  }}
                  placeholder="cth. Raka Pratama"
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#233044] placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 focus:ring-[#229EF2]/20 ${
                    validationErrors.studentName
                      ? 'border-[#229EF2]'
                      : 'border-[#DCE8F5] focus:border-[#229EF2]'
                  }`}
                />
                {validationErrors.studentName && (
                  <p className="mt-1 text-xs font-medium text-[#229EF2]">
                    {validationErrors.studentName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="institution-name"
                  className="block text-xs font-medium text-[#233044]"
                >
                  Nama Lembaga <span className="text-[#229EF2]">*</span>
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
                  placeholder="cth. Bintang Pelajar atau Les Privat"
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#233044] placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 focus:ring-[#229EF2]/20 ${
                    validationErrors.institutionName
                      ? 'border-[#229EF2]'
                      : 'border-[#DCE8F5] focus:border-[#229EF2]'
                  }`}
                />
                <datalist id="institution-suggestions">
                  {institutionSuggestions.map((inst) => (
                    <option key={inst} value={inst} />
                  ))}
                </datalist>
                {validationErrors.institutionName && (
                  <p className="mt-1 text-xs font-medium text-[#229EF2]">
                    {validationErrors.institutionName}
                  </p>
                )}
              </div>
            </div>

            {/* Date, Start Time, End Time */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="session-date" className="block text-xs font-medium text-[#233044]">
                  {sessionType === 'recurring' ? 'Tanggal Mulai' : 'Tanggal Sesi'}{' '}
                  <span className="text-[#229EF2]">*</span>
                </label>
                <input
                  id="session-date"
                  type="date"
                  value={date}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm tabular-nums text-[#233044] focus:outline-none focus:ring-2 focus:ring-[#229EF2]/20 ${
                    validationErrors.date
                      ? 'border-[#229EF2]'
                      : 'border-[#DCE8F5] focus:border-[#229EF2]'
                  }`}
                />
                {validationErrors.date && (
                  <p className="mt-1 text-xs font-medium text-[#229EF2]">{validationErrors.date}</p>
                )}
              </div>

              <div>
                <label htmlFor="start-time" className="block text-xs font-medium text-[#233044]">
                  Jam Mulai <span className="text-[#229EF2]">*</span>
                </label>
                <input
                  id="start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm tabular-nums text-[#233044] focus:outline-none focus:ring-2 focus:ring-[#229EF2]/20 ${
                    validationErrors.startTime
                      ? 'border-[#229EF2]'
                      : 'border-[#DCE8F5] focus:border-[#229EF2]'
                  }`}
                />
                {validationErrors.startTime && (
                  <p className="mt-1 text-xs font-medium text-[#229EF2]">
                    {validationErrors.startTime}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="end-time" className="block text-xs font-medium text-[#233044]">
                    Jam Selesai <span className="text-[#229EF2]">*</span>
                  </label>
                  {computedDuration > 0 && (
                    <span className="text-xs font-semibold tabular-nums text-[#64748B]">
                      {formatDurationLabel(computedDuration)}
                    </span>
                  )}
                </div>
                <input
                  id="end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => handleEndTimeChange(e.target.value)}
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm tabular-nums text-[#233044] focus:outline-none focus:ring-2 focus:ring-[#229EF2]/20 ${
                    validationErrors.endTime
                      ? 'border-[#229EF2]'
                      : 'border-[#DCE8F5] focus:border-[#229EF2]'
                  }`}
                />
                {validationErrors.endTime && (
                  <p className="mt-1 text-xs font-medium text-[#229EF2]">
                    {validationErrors.endTime}
                  </p>
                )}
              </div>
            </div>

            {/* Non-recurring direct Tambah Jadwal strip directly below Tanggal Sesi */}
            {sessionType === 'one-time' && (
              <div data-testid="add-form-extra-dates-section" className="space-y-2.5">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE8F5] bg-[#F2F7FC]/70 px-3.5 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <CalendarPlus
                      className="h-4 w-4 shrink-0 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#233044]">Tambah Jadwal</p>
                      <p className="text-xs text-[#64748B]">
                        {extraDates.length > 0
                          ? `${extraDates.length} tanggal tambahan dipilih.`
                          : 'Tambahkan tanggal lain untuk sesi non-rutin ini.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Tambah Jadwal"
                    aria-expanded={extraPickerOpen}
                    data-testid="add-form-add-schedule-btn"
                    onClick={() => {
                      setExtraPickerOpen((p) => !p);
                      setExtraDateInput(date || defaultDate);
                      setExtraStartInput(startTime);
                      setExtraEndInput(endTime);
                      setExtraError(null);
                    }}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      extraPickerOpen
                        ? 'border-[#229EF2] bg-[#229EF2] text-white'
                        : 'border-[#DCE8F5] bg-white text-[#233044] hover:border-[#229EF2] hover:text-[#229EF2]'
                    }`}
                  >
                    <Plus
                      className={`h-4 w-4 transition-transform ${extraPickerOpen ? 'rotate-45' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {extraError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#F5B0BC] bg-[#FFF0F3] px-3.5 py-2 text-xs font-medium text-[#942336]"
                  >
                    {extraError}
                  </div>
                )}

                {extraPickerOpen && (
                  <div className="rounded-xl border border-[#DCE8F5] bg-[#F2F7FC]/70 px-3.5 py-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_0.8fr_0.8fr_auto] sm:items-end">
                      <div>
                        <label
                          htmlFor="add-extra-date"
                          className="block text-[11px] font-medium text-[#64748B]"
                        >
                          Tanggal
                        </label>
                        <input
                          id="add-extra-date"
                          type="date"
                          value={extraDateInput}
                          onChange={(e) => {
                            setExtraDateInput(e.target.value);
                            setExtraError(null);
                          }}
                          className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="add-extra-start"
                          className="block text-[11px] font-medium text-[#64748B]"
                        >
                          Jam Mulai
                        </label>
                        <input
                          id="add-extra-start"
                          type="time"
                          value={extraStartInput}
                          onChange={(e) => {
                            const dur = calculateDurationMinutes(extraStartInput, extraEndInput);
                            setExtraStartInput(e.target.value);
                            if (dur >= 15) {
                              setExtraEndInput(calculateEndTime(e.target.value, dur));
                            }
                            setExtraError(null);
                          }}
                          className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="add-extra-end"
                          className="block text-[11px] font-medium text-[#64748B]"
                        >
                          Jam Selesai
                        </label>
                        <input
                          id="add-extra-end"
                          type="time"
                          value={extraEndInput}
                          onChange={(e) => {
                            setExtraEndInput(e.target.value);
                            setExtraError(null);
                          }}
                          className="mt-1 w-full rounded-lg border border-[#DCE8F5] bg-white px-2.5 py-1.5 text-xs tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        aria-label="Tambahkan tanggal"
                        data-testid="add-form-confirm-schedule-btn"
                        onClick={() => {
                          setExtraError(null);
                          if (!isValidDateString(extraDateInput)) {
                            setExtraError('Pilih tanggal jadwal tambahan yang valid.');
                            return;
                          }
                          if (
                            !isValidTimeString(extraStartInput) ||
                            !isValidTimeString(extraEndInput) ||
                            calculateDurationMinutes(extraStartInput, extraEndInput) < 15
                          ) {
                            setExtraError('Jam selesai harus minimal 15 menit setelah jam mulai.');
                            return;
                          }
                          if (extraDateInput === date) {
                            setExtraError(
                              `${formatDisplayDate(extraDateInput)} sudah menjadi Tanggal Sesi utama.`,
                            );
                            return;
                          }
                          if (extraDates.some((x) => x.date === extraDateInput)) {
                            setExtraError(
                              `${formatDisplayDate(extraDateInput)} sudah ada di daftar jadwal tambahan.`,
                            );
                            return;
                          }
                          const conflict = checkOccurrenceDateConflict(
                            '__draft__',
                            extraDateInput,
                            extraStartInput,
                            extraEndInput,
                            sessions,
                          );
                          if (conflict.hasConflict) {
                            setExtraError(
                              conflict.message ?? 'Jadwal bentrok pada tanggal tersebut.',
                            );
                            return;
                          }

                          const dur = calculateDurationMinutes(extraStartInput, extraEndInput);
                          setExtraDates((prev) =>
                            [
                              ...prev,
                              {
                                date: extraDateInput,
                                startTime: extraStartInput,
                                endTime: extraEndInput,
                                durationMinutes: dur,
                                kind: 'extra' as const,
                                cancelled: false,
                              },
                            ].sort((a, b) => a.date.localeCompare(b.date)),
                          );
                          setExtraPickerOpen(false);
                          setConflictAlert(null);
                        }}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#229EF2] text-white hover:bg-[#198CD9] sm:mb-0.5"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                {extraDates.length > 0 && (
                  <div className="space-y-2">
                    {extraDates.map((extra) => (
                      <div
                        key={extra.date}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE8F5] bg-white px-3.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-[#233044]">
                            {formatDisplayDate(extra.date)}
                          </span>
                          <span className="ml-2 text-[11px] font-semibold text-[#64748B] tabular-nums">
                            {extra.startTime} – {extra.endTime} (
                            {formatDurationLabel(extra.durationMinutes)})
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`Hapus jadwal ${formatDisplayDate(extra.date)}`}
                          onClick={() =>
                            setExtraDates((prev) => prev.filter((item) => item.date !== extra.date))
                          }
                          className="rounded-lg border border-[#DCE8F5] bg-[#F2F7FC]/70 p-1.5 text-[#64748B] hover:border-[#229EF2] hover:text-[#229EF2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Session Duration */}
            <div>
              <span className="block text-xs font-medium text-[#233044]">Durasi Sesi</span>
              <div
                role="group"
                aria-label="Pilih durasi sesi"
                className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl border border-[#DCE8F5] bg-[#F2F7FC] p-1 sm:grid-cols-4"
              >
                {durationOptions.map((opt) => {
                  const active = durationPreset === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelectDuration(opt.value)}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#229EF2] text-white shadow-xs'
                          : 'text-[#64748B] hover:text-[#233044]'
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
                    className="text-xs font-medium text-[#64748B] whitespace-nowrap"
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
                    className="w-24 rounded-lg border border-[#DCE8F5] bg-white px-3 py-1.5 text-xs font-bold tabular-nums text-[#233044] focus:border-[#229EF2] focus:outline-none"
                  />
                  <span className="text-xs text-[#64748B]">atau ubah Jam Selesai langsung</span>
                </div>
              )}
            </div>

            {/* Recurrence Settings Panel */}
            {sessionType === 'recurring' && (
              <div
                data-testid="recurrence-settings"
                className="space-y-4 rounded-xl border border-[#315C46]/50 bg-[#E0ECE5]/55 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#1F4230]">
                    Pengaturan Pengulangan
                  </h2>
                  <span className="text-xs font-semibold text-[#315C46]">
                    {intervalWeeks === 1 ? 'Mingguan' : `Setiap ${intervalWeeks} minggu`}
                  </span>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#233044]">
                    Hari Mengajar <span className="text-[#229EF2]">*</span>
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {DAYS_OF_WEEK.map((day) => {
                      const selected = daysOfWeek.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleDayOfWeek(day)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                            selected
                              ? 'border-[#315C46] bg-[#315C46] text-white'
                              : 'border-[#DCE8F5] bg-white text-[#233044] hover:border-[#315C46]'
                          }`}
                        >
                          {DAY_SHORT_ID[day]}
                        </button>
                      );
                    })}
                  </div>
                  {validationErrors.daysOfWeek && (
                    <p className="mt-1 text-xs font-medium text-[#229EF2]">
                      {validationErrors.daysOfWeek}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="recurrence-interval"
                      className="block text-xs font-medium text-[#233044]"
                    >
                      Ulangi Setiap (Minggu)
                    </label>
                    <select
                      id="recurrence-interval"
                      value={intervalWeeks}
                      onChange={(e) => {
                        setIntervalWeeks(Number(e.target.value));
                        setConflictAlert(null);
                      }}
                      className="mt-1.5 w-full rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm text-[#233044] focus:border-[#315C46] focus:outline-none"
                    >
                      <option value={1}>Setiap 1 minggu (Mingguan)</option>
                      <option value={2}>Setiap 2 minggu (Dua mingguan)</option>
                      <option value={3}>Setiap 3 minggu</option>
                      <option value={4}>Setiap 4 minggu</option>
                    </select>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[#233044]">Batas Jadwal</span>
                    <div className="mt-1.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHasEndDate(false);
                          setEndDate('');
                          setValidationErrors((prev) => ({ ...prev, endDate: undefined }));
                        }}
                        className={`flex-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                          !hasEndDate
                            ? 'border-[#315C46] bg-[#315C46] text-white'
                            : 'border-[#DCE8F5] bg-white text-[#64748B]'
                        }`}
                      >
                        Berlanjut
                      </button>
                      <button
                        type="button"
                        onClick={() => setHasEndDate(true)}
                        className={`flex-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                          hasEndDate
                            ? 'border-[#315C46] bg-[#315C46] text-white'
                            : 'border-[#DCE8F5] bg-white text-[#64748B]'
                        }`}
                      >
                        Tanggal Berakhir
                      </button>
                    </div>
                  </div>
                </div>

                {hasEndDate && (
                  <div>
                    <label
                      htmlFor="recurrence-end-date"
                      className="block text-xs font-medium text-[#233044]"
                    >
                      Tanggal Berakhir <span className="text-[#229EF2]">*</span>
                    </label>
                    <input
                      id="recurrence-end-date"
                      type="date"
                      value={endDate}
                      min={date}
                      onChange={(e) => {
                        setEndDate(e.target.value);
                        setConflictAlert(null);
                        setValidationErrors((prev) => ({ ...prev, endDate: undefined }));
                      }}
                      className="mt-1.5 w-full rounded-lg border border-[#DCE8F5] bg-white px-3 py-2 text-sm tabular-nums text-[#233044] focus:border-[#315C46] focus:outline-none sm:max-w-xs"
                    />
                    {validationErrors.endDate && (
                      <p className="mt-1 text-xs font-medium text-[#229EF2]">
                        {validationErrors.endDate}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Teaching Fee & Notes */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="session-price" className="block text-xs font-medium text-[#233044]">
                    Tarif Mengajar <span className="font-normal text-[#64748B]">(opsional)</span>
                  </label>
                  {parsedPricePreview !== undefined && parsedPricePreview >= 0 && (
                    <span
                      data-testid="price-preview"
                      className="text-xs font-bold tabular-nums text-[#229EF2]"
                    >
                      {formatRupiah(parsedPricePreview)}
                    </span>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]"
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
                    placeholder="cth. 150000"
                    className={`w-full rounded-lg border bg-white py-2.5 pl-10 pr-3.5 text-sm tabular-nums text-[#233044] placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 focus:ring-[#229EF2]/20 ${
                      validationErrors.price
                        ? 'border-[#229EF2]'
                        : 'border-[#DCE8F5] focus:border-[#229EF2]'
                    }`}
                  />
                </div>
                {validationErrors.price && (
                  <p className="mt-1 text-xs font-medium text-[#229EF2]">
                    {validationErrors.price}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="session-notes" className="block text-xs font-medium text-[#233044]">
                  Catatan / Kategori{' '}
                  <span className="font-normal text-[#64748B]">(opsional)</span>
                </label>
                <input
                  id="session-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="cth. Matematika Kelas 9 · Persiapan ujian"
                  className="mt-1.5 w-full rounded-lg border border-[#DCE8F5] bg-white px-3.5 py-2.5 text-sm text-[#233044] placeholder:text-[#64748B]/70 focus:border-[#229EF2] focus:outline-none focus:ring-2 focus:ring-[#229EF2]/20"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE8F5] pt-4">
              <button
                type="button"
                onClick={() => onGoToCalendar(date)}
                className="rounded-lg border border-[#DCE8F5] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#233044] hover:bg-[#F2F7FC]"
              >
                Kembali ke Kalender
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 om-btn-primary rounded-full px-6 py-2.5 text-sm font-extrabold text-white transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#229EF2]"
              >
                <span>Simpan Sesi</span>
              </button>
            </div>
          </form>
        </section>

        {/* Right Side Card: High-Contrast Preview */}
        <aside
          aria-label="Pratinjau sesi"
          className="om-card rounded-3xl p-5 space-y-4 lg:col-span-4"
        >
          <h2 className="font-display text-lg font-semibold text-[#233044]">Pratinjau Kartu Kalender</h2>

          <BotanicalDivider />

          <div
            style={{
              backgroundColor: previewColors.bgHex,
              color: previewColors.textHex,
              borderColor: previewColors.borderHex,
            }}
            className="flex items-start gap-3.5 rounded-2xl border p-4"
          >
            <img
              src={sessionType === 'recurring' ? giraffeMascot : penguinMascot}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 rounded-2xl object-cover shadow-xs"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                <span className="truncate">{institutionName.trim() || 'Nama Lembaga'}</span>
                <span className="inline-flex shrink-0 items-center gap-1">
                  {sessionType === 'recurring' && (
                    <Repeat className="h-3 w-3 text-[#2B6A4E]" aria-hidden="true" />
                  )}
                  {sessionType === 'recurring' ? 'Sesi Rutin' : 'Sesi Sekali'}
                </span>
              </div>
              <p className="truncate font-display text-xl font-semibold leading-tight">
                {studentName.trim() || 'Nama Siswa'}
              </p>
              <p className="text-xs font-bold tabular-nums opacity-85">
                {startTime} – {endTime} ·{' '}
                {computedDuration > 0 ? formatDurationLabel(computedDuration) : '—'}
              </p>
              {parsedPricePreview !== undefined && parsedPricePreview >= 0 && (
                <p className="font-display text-base font-semibold tabular-nums text-[#E54D4A]">
                  {formatRupiah(parsedPricePreview)}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5 text-xs text-[#64748B]">
            <p>
              <strong className="text-[#233044]">Jadwal:</strong>{' '}
              {sessionType === 'one-time'
                ? extraDates.length > 0
                  ? `${formatDisplayDate(date)} (+${extraDates.length} jadwal tambahan)`
                  : `${formatDisplayDate(date)} saja`
                : `${intervalWeeks === 1 ? 'Mingguan' : `Setiap ${intervalWeeks} minggu`} pada ${
                    daysOfWeek.map((d) => DAY_SHORT_ID[d]).join(', ') || '—'
                  } (${hasEndDate && endDate ? `s.d. ${formatDisplayDate(endDate)}` : 'Berlanjut'})`}
            </p>
            <p>
              <strong className="text-[#233044]">Cek Bentrok:</strong> Otomatis memeriksa bentrok jam
              terhadap semua sesi aktif satu kali maupun rutin.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

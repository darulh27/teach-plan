import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Repeat,
  Sparkles,
} from 'lucide-react';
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
  calculateDurationMinutes,
  calculateEndTime,
  createCalendarSessionFromDraft,
  detectDurationPreset,
  findCalendarConflict,
  formatDisplayDate,
  formatDurationLabel,
  formatRupiah,
  getDayOfWeekFromDate,
  parsePriceInput,
  resolveInstitutionColors,
  toLocalDateString,
  validateSessionInput,
} from '../utils/scheduleLogic';
import { BotanicalDivider, BotanicalSprig } from './BotanicalMotifs';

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
    () => resolveInstitutionColors(institutionName || 'Private Tutoring', institutions),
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

    // Clear student, fee, and notes for smooth rapid entry
    setStudentName('');
    setPriceInput('');
    setNotes('');
  };

  const durationOptions: Array<{ value: DurationPreset; label: string }> = [
    { value: '60', label: '1 hr' },
    { value: '90', label: '1.5 hrs' },
    { value: '120', label: '2 hrs' },
    { value: 'custom', label: 'Custom' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="font-accent text-base italic text-[#923D52]">
              Create a new calendar entry
            </span>
            <BotanicalSprig className="hidden h-5 w-12 sm:block" />
          </div>
          <h1 className="mt-0.5 font-display text-3xl tracking-tight text-[#45363A] sm:text-4xl text-balance">
            Add Teaching Session
          </h1>
          <p className="mt-1 text-sm text-[#897A76]">
            Schedule a single one-time workshop or a recurring weekly lesson with automatic
            conflict detection.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Main Form */}
        <section
          aria-label="Add session form"
          className="rounded-2xl border border-[#E6D9C8] bg-white p-5 shadow-xs sm:p-7 lg:col-span-8"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Conflict Warning Banner */}
            {conflictAlert?.hasConflict && conflictAlert.conflictingOccurrence && (
              <div
                role="alert"
                data-testid="conflict-alert"
                className="rounded-xl border border-[#D99AA5] bg-[#F0D9D7]/70 p-4 text-[#45363A]"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 text-[#923D52] shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="font-display text-base text-[#923D52]">
                      {conflictAlert.title}
                    </p>
                    <p className="text-sm font-semibold text-[#45363A]">
                      {conflictAlert.message}
                    </p>
                    <div className="rounded-lg border border-[#E3C0BD] bg-white px-3.5 py-2 text-xs text-[#45363A]">
                      <span className="font-bold text-[#923D52]">Conflicting Institution:</span>{' '}
                      {conflictAlert.conflictingOccurrence.institutionName} ·{' '}
                      {conflictAlert.conflictingOccurrence.sessionType === 'recurring'
                        ? 'Recurring Series'
                        : 'One-Time Session'}
                    </div>
                    <p className="text-xs text-[#897A76]">
                      Adjust the date, weekday, or time range before saving this session.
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
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A8B59A] bg-[#E3E9D9]/80 px-4 py-3 text-sm text-[#405C48]"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-bold">
                      Session saved! {lastSavedSession.studentName} ({lastSavedSession.startTime}–
                      {lastSavedSession.endTime})
                    </p>
                    <p className="text-xs opacity-90">
                      {lastSavedSession.sessionType === 'one-time'
                        ? `One-Time Session on ${formatDisplayDate(lastSavedSession.date)}`
                        : `Recurring schedule starting ${formatDisplayDate(lastSavedSession.date)}`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToCalendar(lastSavedSession.date)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#405C48] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#334b3a]"
                >
                  <span>View on Calendar</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* 1. Student Name & 2. Institution Name */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="student-name" className="block text-xs font-bold text-[#45363A]">
                  Student Name <span className="text-[#923D52]">*</span>
                </label>
                <input
                  id="student-name"
                  type="text"
                  value={studentName}
                  onChange={(e) => {
                    setStudentName(e.target.value);
                    setValidationErrors((prev) => ({ ...prev, studentName: undefined }));
                  }}
                  placeholder="e.g. Raka Pratama"
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#45363A] placeholder:text-[#897A76]/60 focus:outline-none focus:ring-2 focus:ring-[#923D52]/20 ${
                    validationErrors.studentName
                      ? 'border-[#923D52]'
                      : 'border-[#DDD0BE] focus:border-[#923D52]'
                  }`}
                />
                {validationErrors.studentName && (
                  <p className="mt-1 text-xs font-semibold text-[#923D52]">
                    {validationErrors.studentName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="institution-name" className="block text-xs font-bold text-[#45363A]">
                  Institution Name <span className="text-[#923D52]">*</span>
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
                  placeholder="e.g. Bintang Pelajar or Private Tutoring"
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#45363A] placeholder:text-[#897A76]/60 focus:outline-none focus:ring-2 focus:ring-[#923D52]/20 ${
                    validationErrors.institutionName
                      ? 'border-[#923D52]'
                      : 'border-[#DDD0BE] focus:border-[#923D52]'
                  }`}
                />
                <datalist id="institution-suggestions">
                  {institutionSuggestions.map((inst) => (
                    <option key={inst} value={inst} />
                  ))}
                </datalist>
                {validationErrors.institutionName && (
                  <p className="mt-1 text-xs font-semibold text-[#923D52]">
                    {validationErrors.institutionName}
                  </p>
                )}
              </div>
            </div>

            {/* 7. Session Type: One-Time vs Recurring */}
            <div>
              <span className="block text-xs font-bold text-[#45363A]">Session Type</span>
              <div
                role="group"
                aria-label="Choose session type"
                className="mt-1.5 grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <button
                  type="button"
                  aria-pressed={sessionType === 'one-time'}
                  onClick={() => {
                    setSessionType('one-time');
                    setConflictAlert(null);
                  }}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                    sessionType === 'one-time'
                      ? 'border-[#923D52] bg-[#F0D9D7]/45 text-[#45363A]'
                      : 'border-[#DDD0BE] bg-[#FAF8F6] text-[#897A76] hover:border-[#923D52]/40'
                  }`}
                >
                  <Calendar
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      sessionType === 'one-time' ? 'text-[#923D52]' : 'text-[#897A76]'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#45363A]">One-Time Session</p>
                    <p className="mt-0.5 text-xs text-[#897A76]">
                      Occurs only on the specific date selected.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-pressed={sessionType === 'recurring'}
                  onClick={() => {
                    setSessionType('recurring');
                    setConflictAlert(null);
                    if (daysOfWeek.length === 0 && date) {
                      setDaysOfWeek([getDayOfWeekFromDate(date)]);
                    }
                  }}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                    sessionType === 'recurring'
                      ? 'border-[#405C48] bg-[#E3E9D9]/70 text-[#45363A]'
                      : 'border-[#DDD0BE] bg-[#FAF8F6] text-[#897A76] hover:border-[#405C48]/40'
                  }`}
                >
                  <Repeat
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      sessionType === 'recurring' ? 'text-[#405C48]' : 'text-[#897A76]'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#45363A]">Recurring Session</p>
                    <p className="mt-0.5 text-xs text-[#897A76]">
                      Repeats weekly or on a custom week interval.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* 3. Date, 4. Start Time, 5. End Time */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="session-date" className="block text-xs font-bold text-[#45363A]">
                  {sessionType === 'recurring' ? 'Start Date' : 'Session Date'}{' '}
                  <span className="text-[#923D52]">*</span>
                </label>
                <input
                  id="session-date"
                  type="date"
                  value={date}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm tabular-nums text-[#45363A] focus:outline-none focus:ring-2 focus:ring-[#923D52]/20 ${
                    validationErrors.date
                      ? 'border-[#923D52]'
                      : 'border-[#DDD0BE] focus:border-[#923D52]'
                  }`}
                />
                {validationErrors.date && (
                  <p className="mt-1 text-xs font-semibold text-[#923D52]">
                    {validationErrors.date}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="start-time" className="block text-xs font-bold text-[#45363A]">
                  Start Time <span className="text-[#923D52]">*</span>
                </label>
                <input
                  id="start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm tabular-nums text-[#45363A] focus:outline-none focus:ring-2 focus:ring-[#923D52]/20 ${
                    validationErrors.startTime
                      ? 'border-[#923D52]'
                      : 'border-[#DDD0BE] focus:border-[#923D52]'
                  }`}
                />
                {validationErrors.startTime && (
                  <p className="mt-1 text-xs font-semibold text-[#923D52]">
                    {validationErrors.startTime}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="end-time" className="block text-xs font-bold text-[#45363A]">
                    End Time <span className="text-[#923D52]">*</span>
                  </label>
                  {computedDuration > 0 && (
                    <span className="text-[11px] font-semibold tabular-nums text-[#897A76]">
                      {formatDurationLabel(computedDuration)}
                    </span>
                  )}
                </div>
                <input
                  id="end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => handleEndTimeChange(e.target.value)}
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm tabular-nums text-[#45363A] focus:outline-none focus:ring-2 focus:ring-[#923D52]/20 ${
                    validationErrors.endTime
                      ? 'border-[#923D52]'
                      : 'border-[#DDD0BE] focus:border-[#923D52]'
                  }`}
                />
                {validationErrors.endTime && (
                  <p className="mt-1 text-xs font-semibold text-[#923D52]">
                    {validationErrors.endTime}
                  </p>
                )}
              </div>
            </div>

            {/* 6. Session Duration */}
            <div>
              <span className="block text-xs font-bold text-[#45363A]">Session Duration</span>
              <div
                role="group"
                aria-label="Choose session duration"
                className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl border border-[#E6D9C8] bg-[#FAF8F6] p-1 sm:grid-cols-4"
              >
                {durationOptions.map((opt) => {
                  const active = durationPreset === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelectDuration(opt.value)}
                      className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#923D52] shadow-xs'
                          : 'text-[#897A76] hover:text-[#45363A]'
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
                    className="text-xs font-semibold text-[#897A76] whitespace-nowrap"
                  >
                    Duration (minutes):
                  </label>
                  <input
                    id="custom-duration-minutes"
                    type="number"
                    min={15}
                    max={720}
                    step={5}
                    value={customMinutes}
                    onChange={(e) => handleCustomMinutesChange(e.target.value)}
                    className="w-24 rounded-lg border border-[#DDD0BE] bg-white px-3 py-1.5 text-xs font-bold tabular-nums text-[#45363A] focus:border-[#923D52] focus:outline-none"
                  />
                  <span className="text-xs text-[#897A76]">or edit End Time directly</span>
                </div>
              )}
            </div>

            {/* Recurrence Settings Panel (only when Recurring Session is chosen) */}
            {sessionType === 'recurring' && (
              <div
                data-testid="recurrence-settings"
                className="space-y-4 rounded-xl border border-[#C7D3B7] bg-[#E3E9D9]/35 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg text-[#405C48]">Recurrence Settings</h2>
                  <span className="text-xs font-semibold text-[#405C48]">
                    {intervalWeeks === 1 ? 'Weekly' : `Every ${intervalWeeks} weeks`}
                  </span>
                </div>

                {/* Multi-day selector */}
                <div>
                  <span className="block text-xs font-bold text-[#45363A]">
                    Teaching Days <span className="text-[#923D52]">*</span>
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
                          className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                            selected
                              ? 'border-[#405C48] bg-[#405C48] text-white'
                              : 'border-[#DDD0BE] bg-white text-[#45363A] hover:border-[#405C48]/50'
                          }`}
                        >
                          {DAY_SHORT_EN[day]}
                        </button>
                      );
                    })}
                  </div>
                  {validationErrors.daysOfWeek && (
                    <p className="mt-1 text-xs font-semibold text-[#923D52]">
                      {validationErrors.daysOfWeek}
                    </p>
                  )}
                </div>

                {/* Custom Recurrence Interval & End Date */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="recurrence-interval"
                      className="block text-xs font-bold text-[#45363A]"
                    >
                      Repeat Every (Weeks)
                    </label>
                    <select
                      id="recurrence-interval"
                      value={intervalWeeks}
                      onChange={(e) => {
                        setIntervalWeeks(Number(e.target.value));
                        setConflictAlert(null);
                      }}
                      className="mt-1.5 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm text-[#45363A] focus:border-[#405C48] focus:outline-none"
                    >
                      <option value={1}>Every 1 week (Weekly)</option>
                      <option value={2}>Every 2 weeks (Biweekly)</option>
                      <option value={3}>Every 3 weeks</option>
                      <option value={4}>Every 4 weeks</option>
                    </select>
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-[#45363A]">Schedule End</span>
                    <div className="mt-1.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHasEndDate(false);
                          setEndDate('');
                          setValidationErrors((prev) => ({ ...prev, endDate: undefined }));
                        }}
                        className={`flex-1 rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors ${
                          !hasEndDate
                            ? 'border-[#405C48] bg-[#405C48] text-white'
                            : 'border-[#DDD0BE] bg-white text-[#897A76]'
                        }`}
                      >
                        Ongoing
                      </button>
                      <button
                        type="button"
                        onClick={() => setHasEndDate(true)}
                        className={`flex-1 rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors ${
                          hasEndDate
                            ? 'border-[#405C48] bg-[#405C48] text-white'
                            : 'border-[#DDD0BE] bg-white text-[#897A76]'
                        }`}
                      >
                        End Date
                      </button>
                    </div>
                  </div>
                </div>

                {hasEndDate && (
                  <div>
                    <label htmlFor="recurrence-end-date" className="block text-xs font-bold text-[#45363A]">
                      End Date <span className="text-[#923D52]">*</span>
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
                      className="mt-1.5 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm tabular-nums text-[#45363A] focus:border-[#405C48] focus:outline-none sm:max-w-xs"
                    />
                    {validationErrors.endDate && (
                      <p className="mt-1 text-xs font-semibold text-[#923D52]">
                        {validationErrors.endDate}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 9. Teaching Fee (Optional) & 8. Notes (Optional) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="session-price" className="block text-xs font-bold text-[#45363A]">
                    Teaching Fee <span className="font-normal text-[#897A76]">(optional)</span>
                  </label>
                  {parsedPricePreview !== undefined && parsedPricePreview >= 0 && (
                    <span
                      data-testid="price-preview"
                      className="text-xs font-bold tabular-nums text-[#923D52]"
                    >
                      {formatRupiah(parsedPricePreview)}
                    </span>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#897A76]"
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
                    placeholder="e.g. 150000"
                    className={`w-full rounded-lg border bg-white py-2.5 pl-10 pr-3.5 text-sm tabular-nums text-[#45363A] placeholder:text-[#897A76]/60 focus:outline-none focus:ring-2 focus:ring-[#923D52]/20 ${
                      validationErrors.price
                        ? 'border-[#923D52]'
                        : 'border-[#DDD0BE] focus:border-[#923D52]'
                    }`}
                  />
                </div>
                {validationErrors.price && (
                  <p className="mt-1 text-xs font-semibold text-[#923D52]">
                    {validationErrors.price}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="session-notes" className="block text-xs font-bold text-[#45363A]">
                  Notes <span className="font-normal text-[#897A76]">(optional)</span>
                </label>
                <input
                  id="session-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Grade 9 Algebra · Exam prep"
                  className="mt-1.5 w-full rounded-lg border border-[#DDD0BE] bg-white px-3.5 py-2.5 text-sm text-[#45363A] placeholder:text-[#897A76]/60 focus:border-[#923D52] focus:outline-none focus:ring-2 focus:ring-[#923D52]/20"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6D9C8] pt-4">
              <button
                type="button"
                onClick={() => onGoToCalendar(date)}
                className="rounded-lg border border-[#DDD0BE] bg-white px-4 py-2.5 text-xs font-bold text-[#45363A] hover:bg-[#FAF8F6]"
              >
                Back to Calendar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#923D52] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#7D3245] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#923D52]"
              >
                <span>Save Session</span>
              </button>
            </div>
          </form>
        </section>

        {/* Right Side Card: Stationery Preview */}
        <aside
          aria-label="Session preview"
          className="rounded-2xl border border-[#E6D9C8] bg-white p-5 shadow-xs space-y-4 lg:col-span-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-[#45363A]">Calendar Card Preview</h2>
            <Sparkles className="h-4 w-4 text-[#C4A36A]" aria-hidden="true" />
          </div>

          <BotanicalDivider />

          <div
            style={{
              backgroundColor: previewColors.bgHex,
              color: previewColors.textHex,
              borderColor: previewColors.borderHex,
            }}
            className="rounded-xl border p-4 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span>{institutionName.trim() || 'Institution Name'}</span>
              <span className="inline-flex items-center gap-1">
                {sessionType === 'recurring' && <Repeat className="h-3 w-3" aria-hidden="true" />}
                {sessionType === 'recurring' ? 'Recurring' : 'One-Time'}
              </span>
            </div>
            <p className="font-display text-xl">
              {studentName.trim() || 'Student Name'}
            </p>
            <p className="text-xs font-semibold tabular-nums opacity-90">
              {startTime} – {endTime} · {computedDuration > 0 ? formatDurationLabel(computedDuration) : '—'}
            </p>
            {parsedPricePreview !== undefined && parsedPricePreview >= 0 && (
              <p className="text-xs font-bold tabular-nums">{formatRupiah(parsedPricePreview)}</p>
            )}
          </div>

          <div className="space-y-1.5 text-xs text-[#897A76]">
            <p>
              <strong className="text-[#45363A]">Schedule:</strong>{' '}
              {sessionType === 'one-time'
                ? `${formatDisplayDate(date)} only`
                : `${intervalWeeks === 1 ? 'Weekly' : `Every ${intervalWeeks} weeks`} on ${
                    daysOfWeek.map((d) => DAY_SHORT_EN[d]).join(', ') || '—'
                  } (${hasEndDate && endDate ? `until ${formatDisplayDate(endDate)}` : 'Ongoing'})`}
            </p>
            <p>
              <strong className="text-[#45363A]">Conflict Check:</strong> Automatically checks
              overlapping time slots against all active one-time and recurring sessions.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

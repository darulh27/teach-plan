import {
  CalendarSession,
  ConflictCheckResult,
  DAYS_OF_WEEK,
  DayOfWeek,
  DurationPreset,
  ExtraDateEntry,
  InstitutionColorPresetId,
  InstitutionColorTheme,
  InstitutionProfile,
  LegacyTeachingSession,
  MaterializedOccurrence,
  MonthlyStats,
  OccurrenceOverride,
  SessionDraftInput,
  ValidationResult,
} from '../types/schedule';

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export const INSTITUTION_COLOR_THEMES: Record<InstitutionColorPresetId, InstitutionColorTheme> = {
  'palette-red': {
    id: 'palette-red',
    label: 'Merah',
    bgHex: '#FFEAEA',
    textHex: '#9E1111',
    borderHex: '#FF7070',
    swatchHex: '#ff3131',
  },
  'palette-orange': {
    id: 'palette-orange',
    label: 'Oranye',
    bgHex: '#FFF0E6',
    textHex: '#9E4200',
    borderHex: '#FFB480',
    swatchHex: '#ff914d',
  },
  'palette-yellow': {
    id: 'palette-yellow',
    label: 'Kuning',
    bgHex: '#FFF9DE',
    textHex: '#7A5D00',
    borderHex: '#FFE67A',
    swatchHex: '#ffde59',
  },
  'palette-green': {
    id: 'palette-green',
    label: 'Hijau',
    bgHex: '#EFFAE0',
    textHex: '#356600',
    borderHex: '#A6DF59',
    swatchHex: '#74cc00',
  },
  'palette-light-blue': {
    id: 'palette-light-blue',
    label: 'Biru Muda',
    bgHex: '#E6F5FF',
    textHex: '#00568A',
    borderHex: '#7ED0FF',
    swatchHex: '#38b6ff',
  },
  'palette-blue': {
    id: 'palette-blue',
    label: 'Biru',
    bgHex: '#E8ECFF',
    textHex: '#00198C',
    borderHex: '#7084E8',
    swatchHex: '#0025cc',
  },
  'palette-pink': {
    id: 'palette-pink',
    label: 'Merah Muda',
    bgHex: '#FFEDF8',
    textHex: '#8C1D64',
    borderHex: '#FFBCE6',
    swatchHex: '#ff99d8',
  },
  'palette-purple': {
    id: 'palette-purple',
    label: 'Ungu',
    bgHex: '#F3EAFF',
    textHex: '#511C88',
    borderHex: '#C190EB',
    swatchHex: '#9440dd',
  },
  'palette-black': {
    id: 'palette-black',
    label: 'Hitam',
    bgHex: '#EBEBEB',
    textHex: '#111111',
    borderHex: '#8A8A8A',
    swatchHex: '#000000',
  },
  // Legacy preset IDs kept mapped to image-8 palette for lossless localStorage migration
  'institution-a': {
    id: 'institution-a',
    label: 'Biru Muda',
    bgHex: '#E6F5FF',
    textHex: '#00568A',
    borderHex: '#7ED0FF',
    swatchHex: '#38b6ff',
  },
  'institution-b': {
    id: 'institution-b',
    label: 'Hijau',
    bgHex: '#EFFAE0',
    textHex: '#356600',
    borderHex: '#A6DF59',
    swatchHex: '#74cc00',
  },
  'institution-c': {
    id: 'institution-c',
    label: 'Kuning',
    bgHex: '#FFF9DE',
    textHex: '#7A5D00',
    borderHex: '#FFE67A',
    swatchHex: '#ffde59',
  },
  'private-tutoring': {
    id: 'private-tutoring',
    label: 'Ungu',
    bgHex: '#F3EAFF',
    textHex: '#511C88',
    borderHex: '#C190EB',
    swatchHex: '#9440dd',
  },
  'other-sessions': {
    id: 'other-sessions',
    label: 'Merah',
    bgHex: '#FFEAEA',
    textHex: '#9E1111',
    borderHex: '#FF7070',
    swatchHex: '#ff3131',
  },
  'dusty-rose': {
    id: 'dusty-rose',
    label: 'Merah Muda',
    bgHex: '#FFEDF8',
    textHex: '#8C1D64',
    borderHex: '#FFBCE6',
    swatchHex: '#ff99d8',
  },
};

export const INSTITUTION_PRESET_ORDER: InstitutionColorPresetId[] = [
  'palette-red',
  'palette-orange',
  'palette-yellow',
  'palette-green',
  'palette-light-blue',
  'palette-blue',
  'palette-pink',
  'palette-purple',
  'palette-black',
];

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

// ==================== DATE & TIME HELPERS ====================

export function isValidTimeString(time: string): boolean {
  return TIME_REGEX.test(time);
}

export function isValidDateString(dateStr: string): boolean {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } | null {
  if (!isValidDateString(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function formatDateParts(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function toLocalDateString(date: Date = new Date()): string {
  return formatDateParts(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function toLocalTimeString(date: Date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function dateStringToUtcMs(dateStr: string): number {
  const parts = parseDateParts(dateStr);
  if (!parts) return NaN;
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

export function utcMsToDateString(utcMs: number): string {
  const d = new Date(utcMs);
  return formatDateParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const ms = dateStringToUtcMs(dateStr);
  if (Number.isNaN(ms)) return dateStr;
  return utcMsToDateString(ms + days * MS_PER_DAY);
}

export function getDayOfWeekFromDate(dateStr: string): DayOfWeek {
  const ms = dateStringToUtcMs(dateStr);
  if (Number.isNaN(ms)) return 'Senin';
  const jsDay = new Date(ms).getUTCDay(); // 0=Sun, 1=Mon, ...
  const mondayFirstIdx = jsDay === 0 ? 6 : jsDay - 1;
  return DAYS_OF_WEEK[mondayFirstIdx];
}

export function getWeekStartMonday(dateStr: string): string {
  const ms = dateStringToUtcMs(dateStr);
  if (Number.isNaN(ms)) return dateStr;
  const jsDay = new Date(ms).getUTCDay();
  const offsetToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  return utcMsToDateString(ms + offsetToMonday * MS_PER_DAY);
}

export function getMonthBounds(year: number, month1To12: number): {
  startDate: string;
  endDate: string;
  daysInMonth: number;
} {
  const daysInMonth = new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
  return {
    startDate: formatDateParts(year, month1To12, 1),
    endDate: formatDateParts(year, month1To12, daysInMonth),
    daysInMonth,
  };
}

/**
 * Generates a 35- or 42-cell Monday-first calendar grid for a given year & month (1..12).
 */
export function buildMonthCalendarGrid(year: number, month1To12: number): Array<{
  date: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isWeekend: boolean;
}> {
  const { startDate, daysInMonth } = getMonthBounds(year, month1To12);
  const gridStart = getWeekStartMonday(startDate);
  const firstOffsetDays = Math.round((dateStringToUtcMs(startDate) - dateStringToUtcMs(gridStart)) / MS_PER_DAY);
  const totalCells = firstOffsetDays + daysInMonth > 35 ? 42 : 35;

  const cells: Array<{
    date: string;
    dayNumber: number;
    isCurrentMonth: boolean;
    isWeekend: boolean;
  }> = [];

  for (let i = 0; i < totalCells; i += 1) {
    const date = addDaysToDateString(gridStart, i);
    const parts = parseDateParts(date)!;
    const dow = getDayOfWeekFromDate(date);
    cells.push({
      date,
      dayNumber: parts.day,
      isCurrentMonth: parts.year === year && parts.month === month1To12,
      isWeekend: dow === 'Sabtu' || dow === 'Minggu',
    });
  }

  return cells;
}

export function formatDisplayDate(dateStr: string): string {
  const parts = parseDateParts(dateStr);
  if (!parts) return dateStr;
  const monthShort = MONTH_SHORT_ID[parts.month - 1] ?? '';
  const dayNamesId = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const dowIdx = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  return `${dayNamesId[dowIdx]}, ${parts.day} ${monthShort} ${parts.year}`;
}

export function formatMonthYearTitle(year: number, month1To12: number): string {
  const name = MONTH_NAMES_ID[month1To12 - 1] ?? '';
  return `${name} ${year}`;
}

export function timeToMinutes(time: string): number {
  const match = TIME_REGEX.exec(time);
  if (!match) return NaN;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function calculateEndTime(startTime: string, durationMinutes: number): string {
  const start = timeToMinutes(startTime);
  if (Number.isNaN(start) || durationMinutes <= 0) {
    return startTime;
  }
  const end = start + durationMinutes;
  if (end > 23 * 60 + 59) {
    return '23:59';
  }
  return minutesToTime(end);
}

export function calculateDurationMinutes(startTime: string, endTime: string): number {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return 0;
  }
  return end - start;
}

export function detectDurationPreset(durationMinutes: number): DurationPreset {
  if (durationMinutes === 60) return '60';
  if (durationMinutes === 90) return '90';
  if (durationMinutes === 120) return '120';
  return 'custom';
}

export function formatDurationLabel(durationMinutes: number): string {
  if (durationMinutes <= 0) return '0 mnt';
  const hours = Math.floor(durationMinutes / 60);
  const mins = durationMinutes % 60;
  if (hours === 0) return `${mins} mnt`;
  if (mins === 0) return `${hours} jam`;
  if (mins === 30) return `${hours},5 jam`;
  return `${hours}j ${mins}m`;
}

export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function parsePriceInput(raw: string): number | undefined {
  const cleaned = raw.replace(/[^\d-]/g, '').trim();
  if (!cleaned) return undefined;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// ==================== VALIDATION ====================

export function validateSessionInput(input: SessionDraftInput): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  if (!input.studentName.trim()) {
    errors.studentName = 'Nama siswa wajib diisi.';
  }

  if (!input.institutionName.trim()) {
    errors.institutionName = 'Nama lembaga wajib diisi.';
  }

  if (!isValidDateString(input.date)) {
    errors.date = 'Pilih tanggal yang valid.';
  }

  if (!isValidTimeString(input.startTime)) {
    errors.startTime = 'Masukkan jam mulai yang valid.';
  }

  if (!isValidTimeString(input.endTime)) {
    errors.endTime = 'Masukkan jam selesai yang valid.';
  }

  if (isValidTimeString(input.startTime) && isValidTimeString(input.endTime)) {
    const startMins = timeToMinutes(input.startTime);
    const endMins = timeToMinutes(input.endTime);
    if (endMins <= startMins) {
      errors.endTime = 'Jam selesai harus setelah jam mulai.';
    } else if (endMins - startMins < 15) {
      errors.endTime = 'Durasi sesi minimal 15 menit.';
    }
  }

  if (input.sessionType === 'recurring') {
    if (!input.daysOfWeek || input.daysOfWeek.length === 0) {
      errors.daysOfWeek = 'Pilih minimal satu hari mengajar untuk sesi rutin.';
    }
    if (!Number.isFinite(input.intervalWeeks) || input.intervalWeeks < 1 || input.intervalWeeks > 12) {
      errors.intervalWeeks = 'Interval pengulangan harus antara 1 hingga 12 minggu.';
    }
    if (input.hasEndDate) {
      if (!input.endDate || !isValidDateString(input.endDate)) {
        errors.endDate = 'Pilih tanggal berakhir yang valid.';
      } else if (isValidDateString(input.date) && input.endDate < input.date) {
        errors.endDate = 'Tanggal berakhir tidak boleh lebih awal dari tanggal mulai.';
      }
    }
  }

  if (input.price !== undefined) {
    if (!Number.isFinite(input.price) || input.price < 0) {
      errors.price = 'Tarif mengajar tidak boleh negatif.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// ==================== RECURRENCE & OCCURRENCE EXPANSION ====================

export function doesSessionMatchRegularPattern(
  session: CalendarSession,
  targetDate: string,
): boolean {
  if (!isValidDateString(targetDate) || !isValidDateString(session.date)) {
    return false;
  }

  if (session.sessionType === 'one-time') {
    return session.date === targetDate;
  }

  if (targetDate < session.date) {
    return false;
  }

  if (session.endDate && targetDate > session.endDate) {
    return false;
  }

  if (session.excludedDates?.includes(targetDate)) {
    return false;
  }

  const dow = getDayOfWeekFromDate(targetDate);
  if (!session.daysOfWeek.includes(dow)) {
    return false;
  }

  const interval = Math.max(1, session.intervalWeeks || 1);
  if (interval === 1) {
    return true;
  }

  const anchorMondayMs = dateStringToUtcMs(getWeekStartMonday(session.date));
  const targetMondayMs = dateStringToUtcMs(getWeekStartMonday(targetDate));
  const diffWeeks = Math.round((targetMondayMs - anchorMondayMs) / (7 * MS_PER_DAY));
  return diffWeeks >= 0 && diffWeeks % interval === 0;
}

export function doesSessionOccurOnDate(session: CalendarSession, targetDate: string): boolean {
  if (!isValidDateString(targetDate) || !isValidDateString(session.date)) {
    return false;
  }

  if (session.extraDates?.some((entry) => entry.date === targetDate)) {
    return true;
  }

  return doesSessionMatchRegularPattern(session, targetDate);
}

export function buildOccurrenceForDate(
  session: CalendarSession,
  date: string,
  referenceNow: { todayDate: string; nowTime: string } = {
    todayDate: toLocalDateString(),
    nowTime: toLocalTimeString(),
  },
): MaterializedOccurrence | null {
  if (!isValidDateString(date)) {
    return null;
  }

  const extra = session.extraDates?.find((e) => e.date === date);
  if (extra) {
    const durationMinutes =
      extra.durationMinutes > 0
        ? extra.durationMinutes
        : calculateDurationMinutes(extra.startTime, extra.endTime);
    const isCancelled = Boolean(session.isCancelled || extra.cancelled);
    const isCompleted =
      !isCancelled &&
      (date < referenceNow.todayDate ||
        (date === referenceNow.todayDate && extra.endTime <= referenceNow.nowTime));

    return {
      occurrenceKey: `${session.id}__${date}`,
      sessionId: session.id,
      date,
      dayOfWeek: getDayOfWeekFromDate(date),
      studentName: extra.studentName ?? session.studentName,
      institutionName: extra.institutionName ?? session.institutionName,
      sessionType: session.sessionType,
      occurrenceKind: extra.kind,
      movedFromDate: extra.movedFromDate,
      startTime: extra.startTime,
      endTime: extra.endTime,
      durationMinutes,
      price: extra.price !== undefined ? extra.price : session.price,
      notes: extra.notes !== undefined ? extra.notes : session.notes,
      isActive: session.isActive,
      isCancelled,
      isOverridden: true,
      isCompleted,
      sourceSession: session,
    };
  }

  if (!doesSessionMatchRegularPattern(session, date)) {
    return null;
  }

  const override = session.overrides?.[date];
  const startTime = override?.startTime ?? session.startTime;
  const endTime = override?.endTime ?? session.endTime;
  const durationMinutes =
    override?.durationMinutes ?? calculateDurationMinutes(startTime, endTime);
  const isCancelled = Boolean(session.isCancelled || override?.cancelled);
  const isCompleted =
    !isCancelled &&
    (date < referenceNow.todayDate ||
      (date === referenceNow.todayDate && endTime <= referenceNow.nowTime));

  return {
    occurrenceKey: `${session.id}__${date}`,
    sessionId: session.id,
    date,
    dayOfWeek: getDayOfWeekFromDate(date),
    studentName: override?.studentName ?? session.studentName,
    institutionName: override?.institutionName ?? session.institutionName,
    sessionType: session.sessionType,
    occurrenceKind: 'regular',
    startTime,
    endTime,
    durationMinutes,
    price: override?.price !== undefined ? override.price : session.price,
    notes: override?.notes !== undefined ? override.notes : session.notes,
    isActive: session.isActive,
    isCancelled,
    isOverridden: Boolean(override),
    isCompleted,
    sourceSession: session,
  };
}

export function expandSessionsInRange(
  sessions: CalendarSession[],
  rangeStartDate: string,
  rangeEndDate: string,
  options: {
    includeInactiveOrCancelled?: boolean;
    referenceNow?: { todayDate: string; nowTime: string };
  } = {},
): MaterializedOccurrence[] {
  const startMs = dateStringToUtcMs(rangeStartDate);
  const endMs = dateStringToUtcMs(rangeEndDate);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return [];
  }

  const includeInactiveOrCancelled = options.includeInactiveOrCancelled ?? false;
  const referenceNow = options.referenceNow ?? {
    todayDate: toLocalDateString(),
    nowTime: toLocalTimeString(),
  };

  const results: MaterializedOccurrence[] = [];

  for (const session of sessions) {
    if (!includeInactiveOrCancelled && (!session.isActive || session.isCancelled)) {
      continue;
    }

    if (session.sessionType === 'one-time') {
      const seenOneTimeDates = new Set<string>();
      if (session.date >= rangeStartDate && session.date <= rangeEndDate) {
        seenOneTimeDates.add(session.date);
        const occ = buildOccurrenceForDate(session, session.date, referenceNow);
        if (occ && (includeInactiveOrCancelled || !occ.isCancelled)) {
          results.push(occ);
        }
      }
      if (session.extraDates && session.extraDates.length > 0) {
        for (const extra of session.extraDates) {
          if (extra.date < rangeStartDate || extra.date > rangeEndDate) continue;
          if (seenOneTimeDates.has(extra.date)) continue;
          seenOneTimeDates.add(extra.date);
          const occ = buildOccurrenceForDate(session, extra.date, referenceNow);
          if (occ && (includeInactiveOrCancelled || !occ.isCancelled)) {
            results.push(occ);
          }
        }
      }
      continue;
    }

    const seenDates = new Set<string>();

    // 1. Expand extraDates & moved dates inside the requested range (even outside start/endDate)
    if (session.extraDates && session.extraDates.length > 0) {
      for (const extra of session.extraDates) {
        if (extra.date < rangeStartDate || extra.date > rangeEndDate) continue;
        if (seenDates.has(extra.date)) continue;
        seenDates.add(extra.date);
        const occ = buildOccurrenceForDate(session, extra.date, referenceNow);
        if (occ && (includeInactiveOrCancelled || !occ.isCancelled)) {
          results.push(occ);
        }
      }
    }

    // 2. Expand regular recurring pattern within [max(rangeStart, session.date), min(rangeEnd, session.endDate)]
    const effectiveStart = session.date > rangeStartDate ? session.date : rangeStartDate;
    const effectiveEnd =
      session.endDate && session.endDate < rangeEndDate ? session.endDate : rangeEndDate;
    if (effectiveEnd >= effectiveStart) {
      const effStartMs = dateStringToUtcMs(effectiveStart);
      const effEndMs = dateStringToUtcMs(effectiveEnd);

      for (let ms = effStartMs; ms <= effEndMs; ms += MS_PER_DAY) {
        const dateStr = utcMsToDateString(ms);
        if (seenDates.has(dateStr)) continue;
        const occ = buildOccurrenceForDate(session, dateStr, referenceNow);
        if (occ && (includeInactiveOrCancelled || !occ.isCancelled)) {
          seenDates.add(dateStr);
          results.push(occ);
        }
      }
    }
  }

  results.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });

  return results;
}

// ==================== CONFLICT DETECTION ====================

export function doTimeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const a0 = timeToMinutes(startA);
  const a1 = timeToMinutes(endA);
  const b0 = timeToMinutes(startB);
  const b1 = timeToMinutes(endB);

  if ([a0, a1, b0, b1].some((v) => Number.isNaN(v))) {
    return false;
  }

  return a0 < b1 && b0 < a1;
}

/**
 * Checks whether a candidate session (one-time or recurring) conflicts with any existing
 * active one-time or recurring occurrence across a 365-day conflict horizon.
 */
export function findCalendarConflict(
  candidate: CalendarSession,
  existingSessions: CalendarSession[],
  options: {
    excludeSessionId?: string;
    singleOccurrenceDate?: string;
    horizonDays?: number;
  } = {},
): ConflictCheckResult {
  const noConflict: ConflictCheckResult = {
    hasConflict: false,
    conflictingOccurrence: null,
    title: null,
    message: null,
  };

  if (!candidate.isActive || candidate.isCancelled) {
    return noConflict;
  }

  const others = existingSessions.filter((s) => {
    if (options.excludeSessionId && s.id === options.excludeSessionId) return false;
    return s.isActive && !s.isCancelled;
  });

  // Collect candidate occurrences to check
  let candidateOccurrences: MaterializedOccurrence[] = [];

  if (options.singleOccurrenceDate) {
    const occ = buildOccurrenceForDate(candidate, options.singleOccurrenceDate);
    if (occ && !occ.isCancelled) {
      candidateOccurrences = [occ];
    }
  } else if (candidate.sessionType === 'one-time') {
    let minDate = candidate.date;
    let maxDate = candidate.date;
    for (const extra of candidate.extraDates ?? []) {
      if (extra.date < minDate) minDate = extra.date;
      if (extra.date > maxDate) maxDate = extra.date;
    }
    candidateOccurrences = expandSessionsInRange([candidate], minDate, maxDate);
  } else {
    const horizonDays = options.horizonDays ?? Math.max(365, candidate.intervalWeeks * 90);
    const horizonEnd = addDaysToDateString(candidate.date, horizonDays);
    const effectiveEnd =
      candidate.endDate && candidate.endDate < horizonEnd ? candidate.endDate : horizonEnd;
    let rangeStart = candidate.date;
    let rangeEnd = effectiveEnd;
    for (const extra of candidate.extraDates ?? []) {
      if (extra.date < rangeStart) rangeStart = extra.date;
      if (extra.date > rangeEnd) rangeEnd = extra.date;
    }
    candidateOccurrences = expandSessionsInRange([candidate], rangeStart, rangeEnd);
  }

  if (candidateOccurrences.length === 0) {
    return noConflict;
  }

  const minDate = candidateOccurrences[0].date;
  const maxDate = candidateOccurrences[candidateOccurrences.length - 1].date;
  const existingOccurrences = expandSessionsInRange(others, minDate, maxDate);

  // Also check candidate against same series' other dates if editing a single occurrence?
  // Already handled when excludeSessionId is passed; when editing single occurrence on another date,
  // we check against all other occurrences on that date excluding the same session+date!
  const sameDateMap = new Map<string, MaterializedOccurrence[]>();
  for (const existing of existingOccurrences) {
    const list = sameDateMap.get(existing.date) ?? [];
    list.push(existing);
    sameDateMap.set(existing.date, list);
  }

  for (const cand of candidateOccurrences) {
    const sameDayExisting = sameDateMap.get(cand.date);
    if (!sameDayExisting) continue;

    for (const existing of sameDayExisting) {
      if (doTimeRangesOverlap(cand.startTime, cand.endTime, existing.startTime, existing.endTime)) {
        const formattedDate = formatDisplayDate(existing.date);
        return {
          hasConflict: true,
          conflictingOccurrence: existing,
          title: 'Jadwal Bentrok Terdeteksi!',
          message: `Kamu sudah memiliki sesi mengajar dengan ${existing.studentName} pada ${formattedDate} pukul ${existing.startTime}–${existing.endTime}.`,
        };
      }
    }
  }

  return noConflict;
}

// ==================== MONTHLY STATISTICS ====================

export function computeMonthlyStats(
  sessions: CalendarSession[],
  year: number,
  month1To12: number,
): MonthlyStats {
  const { startDate, endDate } = getMonthBounds(year, month1To12);
  const occurrences = expandSessionsInRange(sessions, startDate, endDate, {
    includeInactiveOrCancelled: false,
  });

  let oneTimeSessions = 0;
  let recurringOccurrences = 0;
  let totalMinutes = 0;
  let monthlyIncome = 0;
  const students = new Set<string>();
  const institutions = new Set<string>();

  for (const occ of occurrences) {
    if (occ.sessionType === 'one-time') {
      oneTimeSessions += 1;
    } else {
      recurringOccurrences += 1;
    }
    totalMinutes += Math.max(0, occ.durationMinutes);
    if (typeof occ.price === 'number' && Number.isFinite(occ.price) && occ.price > 0) {
      monthlyIncome += occ.price;
    }
    const studentKey = occ.studentName.trim().toLowerCase();
    const instKey = normalizeInstitutionKey(occ.institutionName);
    if (studentKey) students.add(studentKey);
    if (instKey) institutions.add(instKey);
  }

  const wholeHours = Math.floor(totalMinutes / 60);
  const remMins = totalMinutes % 60;
  let totalHoursLabel = '0 jam';
  if (totalMinutes > 0) {
    if (remMins === 0) {
      totalHoursLabel = `${wholeHours} jam`;
    } else if (remMins === 30) {
      totalHoursLabel = `${wholeHours},5 jam`;
    } else {
      totalHoursLabel = `${(totalMinutes / 60).toFixed(1).replace('.', ',')} jam`;
    }
  }

  const pausedCount = sessions.filter((s) => !s.isActive).length;

  return {
    totalSessions: occurrences.length,
    oneTimeSessions,
    recurringOccurrences,
    totalMinutes,
    totalHoursLabel,
    activeStudents: students.size,
    activeInstitutions: institutions.size,
    monthlyIncome,
    pausedCount,
  };
}

// ==================== TIMETABLE RANGE (WEEK VIEW) ====================

export function computeTimetableHourRange(occurrences: MaterializedOccurrence[]): {
  startHour: number;
  endHour: number;
} {
  const DEFAULT_START = 9;
  const DEFAULT_END = 20;

  if (occurrences.length === 0) {
    return { startHour: DEFAULT_START, endHour: DEFAULT_END };
  }

  let minStartMinutes = Infinity;
  let maxEndMinutes = -Infinity;

  for (const occ of occurrences) {
    const s = timeToMinutes(occ.startTime);
    const e = timeToMinutes(occ.endTime);
    if (!Number.isNaN(s)) minStartMinutes = Math.min(minStartMinutes, s);
    if (!Number.isNaN(e)) maxEndMinutes = Math.max(maxEndMinutes, e);
  }

  if (!Number.isFinite(minStartMinutes) || !Number.isFinite(maxEndMinutes)) {
    return { startHour: DEFAULT_START, endHour: DEFAULT_END };
  }

  const earliestHour = Math.floor(minStartMinutes / 60);
  const latestHour = Math.ceil(maxEndMinutes / 60);
  const startHour = Math.max(0, earliestHour);
  const minComfortEnd = Math.min(22, startHour + 4);
  const endHour = latestHour > 22 ? Math.min(24, latestHour) : Math.max(latestHour, minComfortEnd);

  return { startHour, endHour };
}

// ==================== INSTITUTIONS & COLORS ====================

export function normalizeInstitutionKey(name: string): string {
  return name.trim().toLowerCase();
}

export function inferDefaultPresetForInstitution(
  institutionName: string,
  fallbackIndex: number,
): InstitutionColorPresetId {
  const lower = normalizeInstitutionKey(institutionName);
  if (lower.includes('privat') || lower.includes('private') || lower.includes('mandiri')) {
    return 'private-tutoring';
  }
  const cycle: InstitutionColorPresetId[] = [
    'institution-a',
    'institution-b',
    'institution-c',
    'private-tutoring',
    'other-sessions',
    'dusty-rose',
  ];
  return cycle[fallbackIndex % cycle.length];
}

export function syncInstitutionProfiles(
  sessions: CalendarSession[],
  existingProfiles: InstitutionProfile[],
): InstitutionProfile[] {
  const byKey = new Map<string, InstitutionProfile>();
  for (const profile of existingProfiles) {
    byKey.set(profile.key, profile);
  }

  const uniqueNames: Array<{ key: string; name: string }> = [];
  for (const session of sessions) {
    const trimmed = session.institutionName.trim();
    if (!trimmed) continue;
    const key = normalizeInstitutionKey(trimmed);
    if (!uniqueNames.some((n) => n.key === key)) {
      uniqueNames.push({ key, name: trimmed });
    }
  }

  uniqueNames.sort((a, b) => a.key.localeCompare(b.key));

  uniqueNames.forEach((item, idx) => {
    if (!byKey.has(item.key)) {
      byKey.set(item.key, {
        key: item.key,
        name: item.name,
        colorPresetId: inferDefaultPresetForInstitution(item.name, idx),
      });
    }
  });

  return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function resolveInstitutionColors(
  institutionName: string,
  profiles: InstitutionProfile[],
  fallbackIndex = 0,
): { bgHex: string; textHex: string; borderHex: string; swatchHex: string } {
  const key = normalizeInstitutionKey(institutionName);
  const profile = profiles.find((p) => p.key === key);

  if (profile?.customBgHex && profile?.customTextHex) {
    return {
      bgHex: profile.customBgHex,
      textHex: profile.customTextHex,
      borderHex: profile.customTextHex + '40',
      swatchHex: profile.customTextHex,
    };
  }

  const presetId =
    profile?.colorPresetId ?? inferDefaultPresetForInstitution(institutionName, fallbackIndex);
  const theme = INSTITUTION_COLOR_THEMES[presetId] ?? INSTITUTION_COLOR_THEMES['other-sessions'];
  return {
    bgHex: theme.bgHex,
    textHex: theme.textHex,
    borderHex: theme.borderHex,
    swatchHex: theme.swatchHex,
  };
}

// ==================== CREATION & SERIES MUTATION HELPERS ====================

export function createCalendarSessionFromDraft(
  input: SessionDraftInput,
  id?: string,
  isActive = true,
): CalendarSession {
  const durationMinutes = calculateDurationMinutes(input.startTime, input.endTime);
  const normalizedPrice =
    typeof input.price === 'number' && Number.isFinite(input.price) && input.price >= 0
      ? Math.round(input.price)
      : undefined;

  const isRecurring = input.sessionType === 'recurring';
  const daysOfWeek = isRecurring
    ? Array.from(
        new Set(
          input.daysOfWeek.length > 0 ? input.daysOfWeek : [getDayOfWeekFromDate(input.date)],
        ),
      )
    : [getDayOfWeekFromDate(input.date)];

  const normalizedExtras =
    !isRecurring && input.extraDates && input.extraDates.length > 0
      ? [...input.extraDates]
          .filter((e) => e.date !== input.date && isValidDateString(e.date))
          .sort((a, b) => a.date.localeCompare(b.date))
      : undefined;

  return {
    id: id ?? `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    studentName: input.studentName.trim(),
    institutionName: input.institutionName.trim(),
    sessionType: input.sessionType,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    durationMinutes,
    daysOfWeek,
    intervalWeeks: isRecurring ? Math.max(1, Math.round(input.intervalWeeks || 1)) : 1,
    endDate: isRecurring && input.hasEndDate && input.endDate ? input.endDate : undefined,
    extraDates: normalizedExtras && normalizedExtras.length > 0 ? normalizedExtras : undefined,
    price: normalizedPrice,
    notes: input.notes?.trim() ? input.notes.trim() : undefined,
    isActive,
    isCancelled: false,
    createdAt: Date.now(),
  };
}

/**
 * Checks conflict for a single occurrence date & time against all active occurrences
 * across ALL sessions (including other dates of the same session, while ignoring `ignoreSelfDate`).
 */
export function checkOccurrenceDateConflict(
  sessionId: string,
  targetDate: string,
  startTime: string,
  endTime: string,
  allSessions: CalendarSession[],
  options: { ignoreSelfDate?: string } = {},
): ConflictCheckResult {
  const noConflict: ConflictCheckResult = {
    hasConflict: false,
    conflictingOccurrence: null,
    title: null,
    message: null,
  };

  if (!isValidDateString(targetDate) || !isValidTimeString(startTime) || !isValidTimeString(endTime)) {
    return noConflict;
  }

  const dayOccurrences = expandSessionsInRange(allSessions, targetDate, targetDate, {
    includeInactiveOrCancelled: false,
  });

  for (const existing of dayOccurrences) {
    if (
      existing.sessionId === sessionId &&
      options.ignoreSelfDate &&
      existing.date === options.ignoreSelfDate
    ) {
      continue;
    }
    if (doTimeRangesOverlap(startTime, endTime, existing.startTime, existing.endTime)) {
      const formattedDate = formatDisplayDate(existing.date);
      return {
        hasConflict: true,
        conflictingOccurrence: existing,
        title: 'Jadwal Bentrok Terdeteksi!',
        message: `Kamu sudah memiliki sesi mengajar dengan ${existing.studentName} pada ${formattedDate} pukul ${existing.startTime}–${existing.endTime}.`,
      };
    }
  }

  return noConflict;
}

export function hasOccurrenceOnDate(
  session: CalendarSession,
  targetDate: string,
  options: { ignoreDate?: string } = {},
): { exists: boolean; isCancelled: boolean; kind?: 'regular' | 'extra' | 'moved' } {
  if (!isValidDateString(targetDate)) return { exists: false, isCancelled: false };
  if (options.ignoreDate && options.ignoreDate === targetDate) {
    return { exists: false, isCancelled: false };
  }
  const occ = buildOccurrenceForDate(session, targetDate);
  if (!occ) {
    return { exists: false, isCancelled: false };
  }
  return {
    exists: true,
    isCancelled: occ.isCancelled,
    kind: occ.occurrenceKind,
  };
}

export function addExtraDateToSession(
  session: CalendarSession,
  extra: {
    date: string;
    startTime: string;
    endTime: string;
    studentName?: string;
    institutionName?: string;
    price?: number;
    notes?: string;
  },
): CalendarSession {
  const durationMinutes = calculateDurationMinutes(extra.startTime, extra.endTime);
  const existingExtras = (session.extraDates ?? []).filter((e) => e.date !== extra.date);
  const nextExcluded = session.excludedDates?.filter((d) => d !== extra.date);

  const newEntry: ExtraDateEntry = {
    date: extra.date,
    startTime: extra.startTime,
    endTime: extra.endTime,
    durationMinutes,
    studentName: extra.studentName,
    institutionName: extra.institutionName,
    price: extra.price,
    notes: extra.notes,
    kind: 'extra',
    cancelled: false,
  };

  return {
    ...session,
    excludedDates: nextExcluded && nextExcluded.length > 0 ? nextExcluded : undefined,
    extraDates: [...existingExtras, newEntry].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export function moveSessionOccurrence(
  session: CalendarSession,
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
): CalendarSession {
  const durationMinutes = calculateDurationMinutes(target.startTime, target.endTime);

  const existingExtraAtFrom = session.extraDates?.find((e) => e.date === fromDate);

  if (session.sessionType === 'one-time') {
    if (existingExtraAtFrom) {
      if (target.date === fromDate) {
        return {
          ...session,
          extraDates: (session.extraDates ?? []).map((e) =>
            e.date === fromDate
              ? {
                  ...e,
                  startTime: target.startTime,
                  endTime: target.endTime,
                  durationMinutes,
                  studentName: target.studentName,
                  institutionName: target.institutionName,
                  price: target.price,
                  notes: target.notes,
                  cancelled: false,
                }
              : e,
          ),
        };
      }
      const remaining = (session.extraDates ?? []).filter(
        (e) => e.date !== fromDate && e.date !== target.date,
      );
      if (target.date === session.date) {
        return {
          ...session,
          startTime: target.startTime,
          endTime: target.endTime,
          durationMinutes,
          extraDates: remaining.length > 0 ? remaining : undefined,
        };
      }
      remaining.push({
        date: target.date,
        startTime: target.startTime,
        endTime: target.endTime,
        durationMinutes,
        studentName: target.studentName,
        institutionName: target.institutionName,
        price: target.price,
        notes: target.notes,
        kind: 'moved',
        movedFromDate: existingExtraAtFrom.movedFromDate ?? fromDate,
        cancelled: false,
      });
      return {
        ...session,
        extraDates: remaining.sort((a, b) => a.date.localeCompare(b.date)),
      };
    }

    const cleanedExtras = session.extraDates?.filter((e) => e.date !== target.date);
    return {
      ...session,
      date: target.date,
      daysOfWeek: [getDayOfWeekFromDate(target.date)],
      startTime: target.startTime,
      endTime: target.endTime,
      durationMinutes,
      studentName: target.studentName?.trim() || session.studentName,
      institutionName: target.institutionName?.trim() || session.institutionName,
      price: target.price !== undefined ? target.price : session.price,
      notes: target.notes !== undefined ? target.notes : session.notes,
      extraDates: cleanedExtras && cleanedExtras.length > 0 ? cleanedExtras : undefined,
      isCancelled: false,
    };
  }

  // Case 1: Same date — edit in place
  if (target.date === fromDate) {
    if (existingExtraAtFrom) {
      const nextExtras = (session.extraDates ?? []).map((e) =>
        e.date === fromDate
          ? {
              ...e,
              startTime: target.startTime,
              endTime: target.endTime,
              durationMinutes,
              studentName: target.studentName,
              institutionName: target.institutionName,
              price: target.price,
              notes: target.notes,
              cancelled: false,
            }
          : e,
      );
      return {
        ...session,
        extraDates: nextExtras,
      };
    }

    return applySingleOccurrenceOverride(session, fromDate, {
      startTime: target.startTime,
      endTime: target.endTime,
      durationMinutes,
      studentName: target.studentName,
      institutionName: target.institutionName,
      price: target.price,
      notes: target.notes,
      cancelled: false,
    });
  }

  // Case 2: Different date — remove from fromDate, place onto target.date
  let nextExcluded = [...(session.excludedDates ?? [])];
  const nextOverrides = session.overrides ? { ...session.overrides } : undefined;
  let nextExtras = [...(session.extraDates ?? [])];
  let movedFromDate: string = fromDate;

  if (existingExtraAtFrom) {
    movedFromDate = existingExtraAtFrom.movedFromDate ?? fromDate;
    nextExtras = nextExtras.filter((e) => e.date !== fromDate);
  } else {
    if (!nextExcluded.includes(fromDate)) {
      nextExcluded.push(fromDate);
    }
    if (nextOverrides && fromDate in nextOverrides) {
      delete nextOverrides[fromDate];
    }
  }

  // Check if moving back onto an excluded regular date of this series
  const wasExcludedRegular = nextExcluded.includes(target.date);
  if (wasExcludedRegular) {
    nextExcluded = nextExcluded.filter((d) => d !== target.date);
  }

  const candidateRestored: CalendarSession = {
    ...session,
    excludedDates: nextExcluded.length > 0 ? nextExcluded : undefined,
    overrides: nextOverrides && Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
    extraDates: nextExtras.length > 0 ? nextExtras : undefined,
  };

  if (wasExcludedRegular && doesSessionMatchRegularPattern(candidateRestored, target.date)) {
    const needsTimeOrMetaOverride =
      target.startTime !== session.startTime ||
      target.endTime !== session.endTime ||
      (target.studentName && target.studentName !== session.studentName) ||
      (target.institutionName && target.institutionName !== session.institutionName) ||
      target.price !== session.price ||
      target.notes !== session.notes;

    if (!needsTimeOrMetaOverride) {
      return candidateRestored;
    }

    return applySingleOccurrenceOverride(candidateRestored, target.date, {
      startTime: target.startTime,
      endTime: target.endTime,
      durationMinutes,
      studentName: target.studentName,
      institutionName: target.institutionName,
      price: target.price,
      notes: target.notes,
      cancelled: false,
    });
  }

  // Otherwise store on target.date as a 'moved' entry in extraDates
  nextExtras = nextExtras.filter((e) => e.date !== target.date);
  nextExtras.push({
    date: target.date,
    startTime: target.startTime,
    endTime: target.endTime,
    durationMinutes,
    studentName: target.studentName,
    institutionName: target.institutionName,
    price: target.price,
    notes: target.notes,
    kind: 'moved',
    movedFromDate,
    cancelled: false,
  });

  return {
    ...candidateRestored,
    extraDates: nextExtras.sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export function applySingleOccurrenceOverride(
  session: CalendarSession,
  occurrenceDate: string,
  patch: OccurrenceOverride,
): CalendarSession {
  const existingExtra = session.extraDates?.find((e) => e.date === occurrenceDate);
  if (existingExtra) {
    return {
      ...session,
      extraDates: (session.extraDates ?? []).map((e) =>
        e.date === occurrenceDate
          ? {
              ...e,
              startTime: patch.startTime ?? e.startTime,
              endTime: patch.endTime ?? e.endTime,
              durationMinutes: patch.durationMinutes ?? e.durationMinutes,
              studentName: patch.studentName ?? e.studentName,
              institutionName: patch.institutionName ?? e.institutionName,
              price: patch.price !== undefined ? patch.price : e.price,
              notes: patch.notes !== undefined ? patch.notes : e.notes,
              cancelled: patch.cancelled !== undefined ? patch.cancelled : e.cancelled,
            }
          : e,
      ),
    };
  }

  const existingOverrides = session.overrides ?? {};
  const currentOverride = existingOverrides[occurrenceDate] ?? {};
  return {
    ...session,
    overrides: {
      ...existingOverrides,
      [occurrenceDate]: {
        ...currentOverride,
        ...patch,
      },
    },
  };
}

export function cancelSingleOccurrence(
  session: CalendarSession,
  occurrenceDate: string,
): CalendarSession {
  if (
    session.sessionType === 'one-time' &&
    !(session.extraDates && session.extraDates.length > 0)
  ) {
    return { ...session, isCancelled: true };
  }
  return applySingleOccurrenceOverride(session, occurrenceDate, { cancelled: true });
}

export function restoreSingleOccurrence(
  session: CalendarSession,
  occurrenceDate: string,
): CalendarSession {
  const existingExtra = session.extraDates?.find((e) => e.date === occurrenceDate);
  if (existingExtra) {
    return {
      ...session,
      extraDates: (session.extraDates ?? []).map((e) =>
        e.date === occurrenceDate ? { ...e, cancelled: false } : e,
      ),
    };
  }

  if (session.sessionType === 'one-time' && occurrenceDate === session.date) {
    const nextOverrides = session.overrides ? { ...session.overrides } : undefined;
    if (nextOverrides && nextOverrides[occurrenceDate]) {
      const { cancelled: _ignored, ...rest } = nextOverrides[occurrenceDate];
      if (Object.keys(rest).length === 0) {
        delete nextOverrides[occurrenceDate];
      } else {
        nextOverrides[occurrenceDate] = rest;
      }
    }
    return {
      ...session,
      isCancelled: false,
      isActive: true,
      overrides: nextOverrides && Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
    };
  }

  const nextExcluded = session.excludedDates?.filter((d) => d !== occurrenceDate);
  const nextOverrides = session.overrides ? { ...session.overrides } : undefined;
  if (nextOverrides && nextOverrides[occurrenceDate]) {
    const { cancelled: _ignored, ...rest } = nextOverrides[occurrenceDate];
    if (Object.keys(rest).length === 0) {
      delete nextOverrides[occurrenceDate];
    } else {
      nextOverrides[occurrenceDate] = rest;
    }
  }

  return {
    ...session,
    excludedDates: nextExcluded && nextExcluded.length > 0 ? nextExcluded : undefined,
    overrides: nextOverrides && Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
  };
}

export function excludeSingleOccurrence(
  session: CalendarSession,
  occurrenceDate: string,
): CalendarSession {
  const existingExtra = session.extraDates?.find((e) => e.date === occurrenceDate);
  if (existingExtra) {
    const nextExtras = (session.extraDates ?? []).filter((e) => e.date !== occurrenceDate);
    return {
      ...session,
      extraDates: nextExtras.length > 0 ? nextExtras : undefined,
    };
  }

  const existingExcluded = session.excludedDates ?? [];
  const nextExcluded = existingExcluded.includes(occurrenceDate)
    ? existingExcluded
    : [...existingExcluded, occurrenceDate];
  const nextOverrides = session.overrides ? { ...session.overrides } : undefined;
  if (nextOverrides && occurrenceDate in nextOverrides) {
    delete nextOverrides[occurrenceDate];
  }
  return {
    ...session,
    excludedDates: nextExcluded,
    overrides: nextOverrides && Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
  };
}

/**
 * Returns upcoming & individual occurrences for a recurring session in the management view,
 * including regular dates, extra dates, moved dates, and cancelled dates.
 */
export function getManagedOccurrencesForSession(
  session: CalendarSession,
  windowStart: string,
  windowEnd: string,
  maxItems = 16,
): MaterializedOccurrence[] {
  const effectiveStart = session.date > windowStart ? session.date : windowStart;
  const inWindow = expandSessionsInRange([session], effectiveStart, windowEnd, {
    includeInactiveOrCancelled: true,
  });

  // Also include any extra/moved dates beyond windowEnd or before effectiveStart (from windowStart onward)
  const seenKeys = new Set(inWindow.map((o) => o.occurrenceKey));
  const extraOccurrences: MaterializedOccurrence[] = [];

  for (const extra of session.extraDates ?? []) {
    if (extra.date < windowStart) continue;
    const key = `${session.id}__${extra.date}`;
    if (seenKeys.has(key)) continue;
    const occ = buildOccurrenceForDate(session, extra.date);
    if (occ) {
      extraOccurrences.push(occ);
      seenKeys.add(key);
    }
  }

  const combined = [...inWindow, ...extraOccurrences].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });

  return combined.slice(0, maxItems);
}

export function formatRecurrenceSummary(session: CalendarSession): string {
  if (session.sessionType === 'one-time') {
    const extraCount = session.extraDates?.filter((e) => !e.cancelled).length ?? 0;
    return extraCount > 0
      ? `Sekali · ${formatDisplayDate(session.date)} (+${extraCount} jadwal)`
      : `Sekali · ${formatDisplayDate(session.date)}`;
  }
  const dayShorts = session.daysOfWeek.map((d) => {
    const map: Record<DayOfWeek, string> = {
      Senin: 'Sen',
      Selasa: 'Sel',
      Rabu: 'Rab',
      Kamis: 'Kam',
      Jumat: 'Jum',
      Sabtu: 'Sab',
      Minggu: 'Min',
    };
    return map[d];
  });
  const freq =
    session.intervalWeeks <= 1 ? 'Mingguan' : `Setiap ${session.intervalWeeks} mgg`;
  const endPart = session.endDate ? `s.d. ${formatDisplayDate(session.endDate)}` : 'Berlanjut';
  return `${freq} (${dayShorts.join(', ')}) · ${endPart}`;
}

// ==================== LEGACY V1 MIGRATION ====================

export function migrateLegacySessionsToCalendar(
  legacySessions: LegacyTeachingSession[],
): CalendarSession[] {
  return legacySessions.map((legacy) => {
    const createdDate = new Date(
      typeof legacy.createdAt === 'number' && Number.isFinite(legacy.createdAt)
        ? legacy.createdAt
        : Date.now(),
    );
    // Anchor migrated recurring schedule at the 1st of its creation month so it appears across
    // the full month and all subsequent months without losing any weekly occurrence.
    const anchorMonthStart = formatDateParts(
      createdDate.getFullYear(),
      createdDate.getMonth() + 1,
      1,
    );
    const durationMinutes =
      legacy.durationMinutes > 0
        ? legacy.durationMinutes
        : calculateDurationMinutes(legacy.startTime, legacy.endTime);

    return {
      id: legacy.id,
      studentName: legacy.studentName.trim(),
      institutionName: legacy.institutionName.trim(),
      sessionType: 'recurring',
      date: anchorMonthStart,
      startTime: legacy.startTime,
      endTime: legacy.endTime,
      durationMinutes,
      daysOfWeek: [legacy.day],
      intervalWeeks: 1,
      endDate: undefined,
      price:
        typeof legacy.price === 'number' && Number.isFinite(legacy.price) && legacy.price >= 0
          ? Math.round(legacy.price)
          : undefined,
      notes: legacy.notes?.trim() ? legacy.notes.trim() : undefined,
      isActive: typeof legacy.isActive === 'boolean' ? legacy.isActive : true,
      isCancelled: false,
      migratedFromLegacy: true,
      createdAt: legacy.createdAt || Date.now(),
    };
  });
}

// ==================== INSTITUTION EDIT & DELETE HELPERS ====================

export type DeleteInstitutionStrategy =
  | { mode: 'empty' }
  | { mode: 'delete-all' }
  | { mode: 'reassign'; targetName: string };

export interface InstitutionEditResult {
  ok: boolean;
  error?: string;
  institutions: InstitutionProfile[];
  sessions: CalendarSession[];
}

export interface InstitutionDeleteResult {
  ok: boolean;
  error?: string;
  institutions: InstitutionProfile[];
  sessions: CalendarSession[];
  affectedCount: number;
  targetName?: string;
}

function replaceInstitutionInSession(
  session: CalendarSession,
  matchKey: string,
  nextName: string,
): CalendarSession {
  let changed = false;
  let institutionName = session.institutionName;
  if (normalizeInstitutionKey(session.institutionName) === matchKey) {
    institutionName = nextName;
    changed = true;
  }

  let overrides = session.overrides;
  if (session.overrides) {
    let ovChanged = false;
    const nextOverrides: typeof session.overrides = {};
    for (const [date, ov] of Object.entries(session.overrides)) {
      if (ov.institutionName && normalizeInstitutionKey(ov.institutionName) === matchKey) {
        nextOverrides[date] = { ...ov, institutionName: nextName };
        ovChanged = true;
      } else {
        nextOverrides[date] = ov;
      }
    }
    if (ovChanged) {
      overrides = nextOverrides;
      changed = true;
    }
  }

  let extraDates = session.extraDates;
  if (session.extraDates && session.extraDates.length > 0) {
    let exChanged = false;
    const nextExtras = session.extraDates.map((extra) => {
      if (extra.institutionName && normalizeInstitutionKey(extra.institutionName) === matchKey) {
        exChanged = true;
        return { ...extra, institutionName: nextName };
      }
      return extra;
    });
    if (exChanged) {
      extraDates = nextExtras;
      changed = true;
    }
  }

  if (!changed) return session;
  return { ...session, institutionName, overrides, extraDates };
}

export function editInstitutionAndSyncSessions(
  originalKey: string,
  updated: InstitutionProfile,
  institutions: InstitutionProfile[],
  sessions: CalendarSession[],
): InstitutionEditResult {
  const trimmedName = updated.name.trim();
  if (!trimmedName) {
    return {
      ok: false,
      error: 'Nama lembaga wajib diisi.',
      institutions,
      sessions,
    };
  }

  const nextKey = normalizeInstitutionKey(trimmedName);
  const exists = institutions.some((p) => p.key === originalKey);
  if (!exists) {
    return {
      ok: false,
      error: 'Lembaga tidak ditemukan.',
      institutions,
      sessions,
    };
  }

  if (nextKey !== originalKey && institutions.some((p) => p.key === nextKey)) {
    return {
      ok: false,
      error: `Lembaga "${trimmedName}" sudah ada. Gunakan nama lain.`,
      institutions,
      sessions,
    };
  }

  const cleanedNotes = updated.notes?.trim() ? updated.notes.trim() : undefined;
  const nextProfile: InstitutionProfile = {
    ...updated,
    key: nextKey,
    name: trimmedName,
    notes: cleanedNotes,
    customBgHex: updated.customBgHex || undefined,
    customTextHex: updated.customBgHex ? updated.customTextHex || undefined : undefined,
  };

  const nextInstitutions = institutions
    .map((p) => (p.key === originalKey ? nextProfile : p))
    .sort((a, b) => a.name.localeCompare(b.name));

  const nextSessions = sessions.map((s) =>
    replaceInstitutionInSession(s, originalKey, trimmedName),
  );

  return {
    ok: true,
    institutions: nextInstitutions,
    sessions: nextSessions,
  };
}

export function deleteInstitutionWithStrategy(
  targetKey: string,
  strategy: DeleteInstitutionStrategy,
  institutions: InstitutionProfile[],
  sessions: CalendarSession[],
): InstitutionDeleteResult {
  const target = institutions.find((p) => p.key === targetKey);
  if (!target) {
    return {
      ok: false,
      error: 'Lembaga tidak ditemukan.',
      institutions,
      sessions,
      affectedCount: 0,
    };
  }

  const affectedSessions = sessions.filter(
    (s) => normalizeInstitutionKey(s.institutionName) === targetKey,
  );
  const affectedCount = affectedSessions.length;
  const remainingInstitutions = institutions.filter((p) => p.key !== targetKey);

  if (strategy.mode === 'empty') {
    if (affectedCount > 0) {
      return {
        ok: false,
        error: `Lembaga "${target.name}" masih memiliki ${affectedCount} jadwal tersimpan.`,
        institutions,
        sessions,
        affectedCount,
      };
    }
    return {
      ok: true,
      institutions: remainingInstitutions,
      sessions,
      affectedCount: 0,
    };
  }

  if (strategy.mode === 'delete-all') {
    const nextSessions = sessions.filter(
      (s) => normalizeInstitutionKey(s.institutionName) !== targetKey,
    );
    // Also clean any dangling override/extra references pointing to the deleted institution
    const cleanedSessions = nextSessions.map((s) => {
      let changed = false;
      let overrides = s.overrides;
      if (s.overrides) {
        let ovChanged = false;
        const nextOverrides: typeof s.overrides = {};
        for (const [date, ov] of Object.entries(s.overrides)) {
          if (ov.institutionName && normalizeInstitutionKey(ov.institutionName) === targetKey) {
            const { institutionName: _removed, ...rest } = ov;
            nextOverrides[date] = rest;
            ovChanged = true;
          } else {
            nextOverrides[date] = ov;
          }
        }
        if (ovChanged) {
          overrides = nextOverrides;
          changed = true;
        }
      }
      let extraDates = s.extraDates;
      if (s.extraDates && s.extraDates.length > 0) {
        let exChanged = false;
        const nextExtras = s.extraDates.map((ex) => {
          if (ex.institutionName && normalizeInstitutionKey(ex.institutionName) === targetKey) {
            const { institutionName: _removed, ...rest } = ex;
            exChanged = true;
            return rest;
          }
          return ex;
        });
        if (exChanged) {
          extraDates = nextExtras;
          changed = true;
        }
      }
      return changed ? { ...s, overrides, extraDates } : s;
    });

    return {
      ok: true,
      institutions: remainingInstitutions,
      sessions: cleanedSessions,
      affectedCount,
    };
  }

  // strategy.mode === 'reassign'
  const rawTarget = strategy.targetName.trim();
  if (!rawTarget) {
    return {
      ok: false,
      error: 'Pilih atau tulis nama lembaga tujuan.',
      institutions,
      sessions,
      affectedCount,
    };
  }

  const destKey = normalizeInstitutionKey(rawTarget);
  if (destKey === targetKey) {
    return {
      ok: false,
      error: 'Pilih lembaga tujuan yang berbeda dari lembaga yang dihapus.',
      institutions,
      sessions,
      affectedCount,
    };
  }

  const existingDest = remainingInstitutions.find((p) => p.key === destKey);
  const resolvedDestName = existingDest ? existingDest.name : rawTarget;

  const nextSessions = sessions.map((s) =>
    replaceInstitutionInSession(s, targetKey, resolvedDestName),
  );
  const nextInstitutions = syncInstitutionProfiles(nextSessions, remainingInstitutions);

  return {
    ok: true,
    institutions: nextInstitutions,
    sessions: nextSessions,
    affectedCount,
    targetName: resolvedDestName,
  };
}


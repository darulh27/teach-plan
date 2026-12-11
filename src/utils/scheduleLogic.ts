import {
  ConflictCheckResult,
  DAYS_OF_WEEK,
  DayOfWeek,
  DurationPreset,
  InstitutionTheme,
  SessionDraftInput,
  TeachingSession,
  ValidationResult,
  WeeklyStats,
} from '../types/schedule';

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const INSTITUTION_THEMES: InstitutionTheme[] = [
  {
    id: 'navy-blue',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    titleText: 'text-blue-950',
    metaText: 'text-blue-800',
    swatch: '#1D4ED8',
    solidBg: '#EFF6FF',
  },
  {
    id: 'indigo',
    bg: 'bg-indigo-50',
    border: 'border-indigo-200',
    titleText: 'text-indigo-950',
    metaText: 'text-indigo-800',
    swatch: '#4338CA',
    solidBg: '#EEF2FF',
  },
  {
    id: 'teal',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    titleText: 'text-teal-950',
    metaText: 'text-teal-800',
    swatch: '#0F766E',
    solidBg: '#F0FDFA',
  },
  {
    id: 'amber',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    titleText: 'text-amber-950',
    metaText: 'text-amber-900',
    swatch: '#B45309',
    solidBg: '#FFFBEB',
  },
  {
    id: 'emerald',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    titleText: 'text-emerald-950',
    metaText: 'text-emerald-800',
    swatch: '#047857',
    solidBg: '#ECFDF5',
  },
  {
    id: 'rose',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    titleText: 'text-rose-950',
    metaText: 'text-rose-800',
    swatch: '#BE123C',
    solidBg: '#FFF1F2',
  },
  {
    id: 'sky',
    bg: 'bg-sky-50',
    border: 'border-sky-200',
    titleText: 'text-sky-950',
    metaText: 'text-sky-800',
    swatch: '#0369A1',
    solidBg: '#F0F9FF',
  },
  {
    id: 'slate',
    bg: 'bg-slate-100',
    border: 'border-slate-300',
    titleText: 'text-slate-900',
    metaText: 'text-slate-700',
    swatch: '#334155',
    solidBg: '#F1F5F9',
  },
];

export function isValidTimeString(time: string): boolean {
  return TIME_REGEX.test(time);
}

export function timeToMinutes(time: string): number {
  const match = TIME_REGEX.exec(time);
  if (!match) {
    return NaN;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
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
  if (durationMinutes <= 0) return '0 menit';
  const hours = Math.floor(durationMinutes / 60);
  const mins = durationMinutes % 60;
  if (hours === 0) {
    return `${mins} menit`;
  }
  if (mins === 0) {
    return `${hours} jam`;
  }
  if (mins === 30) {
    return `${hours},5 jam`;
  }
  return `${hours} jam ${mins} mnt`;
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

export function validateSessionInput(input: SessionDraftInput): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  if (!input.studentName.trim()) {
    errors.studentName = 'Nama siswa wajib diisi.';
  }

  if (!input.institutionName.trim()) {
    errors.institutionName = 'Nama lembaga wajib diisi.';
  }

  if (!DAYS_OF_WEEK.includes(input.day)) {
    errors.day = 'Pilih hari yang valid (Senin–Minggu).';
  }

  if (!isValidTimeString(input.startTime)) {
    errors.startTime = 'Format jam mulai tidak valid.';
  }

  if (!isValidTimeString(input.endTime)) {
    errors.endTime = 'Format jam selesai tidak valid.';
  }

  if (isValidTimeString(input.startTime) && isValidTimeString(input.endTime)) {
    const startMins = timeToMinutes(input.startTime);
    const endMins = timeToMinutes(input.endTime);
    if (endMins <= startMins) {
      errors.endTime = 'Jam selesai harus lebih besar dari jam mulai.';
    } else if (endMins - startMins < 15) {
      errors.endTime = 'Durasi sesi minimal 15 menit.';
    }
  }

  if (input.price !== undefined) {
    if (!Number.isFinite(input.price) || input.price < 0) {
      errors.price = 'Harga tidak boleh bernilai negatif.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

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

export function findScheduleConflict(
  candidate: Pick<SessionDraftInput, 'day' | 'startTime' | 'endTime'>,
  existingSessions: TeachingSession[],
  excludeSessionId?: string,
): ConflictCheckResult {
  const candidateStart = timeToMinutes(candidate.startTime);
  const candidateEnd = timeToMinutes(candidate.endTime);

  if (Number.isNaN(candidateStart) || Number.isNaN(candidateEnd) || candidateEnd <= candidateStart) {
    return {
      hasConflict: false,
      conflictingSession: null,
      message: null,
    };
  }

  const conflict = existingSessions.find((session) => {
    if (excludeSessionId && session.id === excludeSessionId) {
      return false;
    }
    if (!session.isActive) {
      return false;
    }
    if (session.day !== candidate.day) {
      return false;
    }
    return doTimeRangesOverlap(
      candidate.startTime,
      candidate.endTime,
      session.startTime,
      session.endTime,
    );
  });

  if (!conflict) {
    return {
      hasConflict: false,
      conflictingSession: null,
      message: null,
    };
  }

  return {
    hasConflict: true,
    conflictingSession: conflict,
    message: `Jadwal bentrok! Kamu sudah memiliki sesi mengajar dengan ${conflict.studentName} pada hari dan waktu tersebut.`,
  };
}

export function getActiveSessions(sessions: TeachingSession[]): TeachingSession[] {
  return sessions.filter((s) => s.isActive);
}

export function computeWeeklyStats(sessions: TeachingSession[]): WeeklyStats {
  const activeSessions = getActiveSessions(sessions);
  const inactiveSessions = sessions.length - activeSessions.length;
  const totalSessions = activeSessions.length;
  const totalMinutes = activeSessions.reduce((sum, s) => sum + Math.max(0, s.durationMinutes), 0);

  const wholeHours = Math.floor(totalMinutes / 60);
  const remainderMinutes = totalMinutes % 60;

  let totalHoursLabel = '0 jam';
  if (totalMinutes > 0) {
    if (remainderMinutes === 0) {
      totalHoursLabel = `${wholeHours} jam`;
    } else if (remainderMinutes === 30) {
      totalHoursLabel = `${wholeHours},5 jam`;
    } else {
      const decimalHours = (totalMinutes / 60).toFixed(1).replace('.', ',');
      totalHoursLabel = `${decimalHours} jam`;
    }
  }

  const studentSet = new Set(
    activeSessions.map((s) => s.studentName.trim().toLowerCase()).filter(Boolean),
  );
  const institutionSet = new Set(
    activeSessions.map((s) => s.institutionName.trim().toLowerCase()).filter(Boolean),
  );

  const totalWeeklyRevenue = activeSessions.reduce(
    (sum, s) => sum + (typeof s.price === 'number' && Number.isFinite(s.price) && s.price > 0 ? s.price : 0),
    0,
  );

  return {
    totalSessions,
    totalMinutes,
    totalHoursLabel,
    uniqueStudents: studentSet.size,
    uniqueInstitutions: institutionSet.size,
    inactiveSessions,
    totalWeeklyRevenue,
  };
}

export function normalizeInstitutionKey(name: string): string {
  return name.trim().toLowerCase();
}

export function buildInstitutionColorMap(
  sessions: TeachingSession[],
): Map<string, { displayName: string; theme: InstitutionTheme }> {
  const map = new Map<string, { displayName: string; theme: InstitutionTheme }>();
  const uniqueNames: Array<{ key: string; displayName: string }> = [];

  for (const session of sessions) {
    const trimmed = session.institutionName.trim();
    if (!trimmed) continue;
    const key = normalizeInstitutionKey(trimmed);
    if (!uniqueNames.some((item) => item.key === key)) {
      uniqueNames.push({ key, displayName: trimmed });
    }
  }

  uniqueNames.sort((a, b) => a.key.localeCompare(b.key));

  uniqueNames.forEach((item, index) => {
    const theme = INSTITUTION_THEMES[index % INSTITUTION_THEMES.length];
    map.set(item.key, {
      displayName: item.displayName,
      theme,
    });
  });

  return map;
}

export function computeTimetableHourRange(sessions: TeachingSession[]): {
  startHour: number;
  endHour: number;
} {
  const DEFAULT_START = 9;
  const DEFAULT_END = 22;

  if (sessions.length === 0) {
    return { startHour: DEFAULT_START, endHour: DEFAULT_END };
  }

  let minStartMinutes = Infinity;
  let maxEndMinutes = -Infinity;

  for (const session of sessions) {
    const s = timeToMinutes(session.startTime);
    const e = timeToMinutes(session.endTime);
    if (!Number.isNaN(s)) {
      minStartMinutes = Math.min(minStartMinutes, s);
    }
    if (!Number.isNaN(e)) {
      maxEndMinutes = Math.max(maxEndMinutes, e);
    }
  }

  if (!Number.isFinite(minStartMinutes) || !Number.isFinite(maxEndMinutes)) {
    return { startHour: DEFAULT_START, endHour: DEFAULT_END };
  }

  const earliestHour = Math.floor(minStartMinutes / 60);
  const latestHour = Math.ceil(maxEndMinutes / 60);

  const startHour = Math.max(0, earliestHour);
  const minComfortEnd = Math.min(22, startHour + 4);
  const endHour =
    latestHour > 22
      ? Math.min(24, latestHour)
      : Math.max(latestHour, minComfortEnd);

  return { startHour, endHour };
}

export function sortSessionsChronologically(sessions: TeachingSession[]): TeachingSession[] {
  const dayOrder = new Map<DayOfWeek, number>(DAYS_OF_WEEK.map((day, idx) => [day, idx]));
  return [...sessions].sort((a, b) => {
    const dayDiff = (dayOrder.get(a.day) ?? 0) - (dayOrder.get(b.day) ?? 0);
    if (dayDiff !== 0) return dayDiff;
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });
}

export function createSessionFromDraft(
  input: SessionDraftInput,
  id?: string,
  isActive = true,
): TeachingSession {
  const durationMinutes = calculateDurationMinutes(input.startTime, input.endTime);
  const normalizedPrice =
    typeof input.price === 'number' && Number.isFinite(input.price) && input.price >= 0
      ? Math.round(input.price)
      : undefined;
  return {
    id: id ?? `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    studentName: input.studentName.trim(),
    institutionName: input.institutionName.trim(),
    day: input.day,
    startTime: input.startTime,
    endTime: input.endTime,
    durationMinutes,
    price: normalizedPrice,
    notes: input.notes?.trim() ? input.notes.trim() : undefined,
    isActive,
    createdAt: Date.now(),
  };
}

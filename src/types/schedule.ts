export const DAYS_OF_WEEK = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export const DAY_SHORT_ID: Record<DayOfWeek, string> = {
  Senin: 'Sen',
  Selasa: 'Sel',
  Rabu: 'Rab',
  Kamis: 'Kam',
  Jumat: 'Jum',
  Sabtu: 'Sab',
  Minggu: 'Min',
};

export const DAY_FULL_ID: Record<DayOfWeek, string> = {
  Senin: 'Senin',
  Selasa: 'Selasa',
  Rabu: 'Rabu',
  Kamis: 'Kamis',
  Jumat: 'Jumat',
  Sabtu: 'Sabtu',
  Minggu: 'Minggu',
};

export type DurationPreset = '60' | '90' | '120' | 'custom';

export type AppView = 'my-calendar' | 'add-session' | 'manage-sessions' | 'institutions';

export type CalendarViewMode = 'month' | 'week' | 'agenda';

export type SessionType = 'one-time' | 'recurring';

/**
 * Legacy v1 weekly schedule record kept for lossless backward-compatible migration.
 */
export interface LegacyTeachingSession {
  id: string;
  studentName: string;
  institutionName: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  price?: number;
  notes?: string;
  isActive: boolean;
  createdAt: number;
}

export interface OccurrenceOverride {
  studentName?: string;
  institutionName?: string;
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  price?: number;
  notes?: string;
  cancelled?: boolean;
}

export type OccurrenceKind = 'regular' | 'extra' | 'moved';

export interface ExtraDateEntry {
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  durationMinutes: number;
  studentName?: string;
  institutionName?: string;
  price?: number;
  notes?: string;
  kind: 'extra' | 'moved';
  movedFromDate?: string; // Original regular date when moved
  cancelled?: boolean;
}

export interface CalendarSession {
  id: string;
  studentName: string;
  institutionName: string;
  sessionType: SessionType;
  /** YYYY-MM-DD: exact date for one-time sessions, or start date of a recurring series */
  date: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  durationMinutes: number;
  /** For recurring sessions: weekdays on which the session repeats */
  daysOfWeek: DayOfWeek[];
  /** For recurring sessions: 1 = weekly, 2 = every 2 weeks, etc. */
  intervalWeeks: number;
  /** Optional YYYY-MM-DD end date for recurring sessions; undefined = ongoing */
  endDate?: string;
  /** Specific regular dates moved/removed from a recurring series */
  excludedDates?: string[];
  /** Per-date overrides when editing/cancelling a single regular occurrence */
  overrides?: Record<string, OccurrenceOverride>;
  /** Individual extra dates or moved occurrences stored separately from recurring rules */
  extraDates?: ExtraDateEntry[];
  price?: number;
  notes?: string;
  /** Active vs paused/holiday (for legacy holiday students & pausing series/sessions) */
  isActive: boolean;
  /** Explicit cancellation flag for one-time sessions */
  isCancelled?: boolean;
  migratedFromLegacy?: boolean;
  createdAt: number;
}

export interface MaterializedOccurrence {
  occurrenceKey: string; // `${sessionId}__${date}`
  sessionId: string;
  date: string; // YYYY-MM-DD
  dayOfWeek: DayOfWeek;
  studentName: string;
  institutionName: string;
  sessionType: SessionType;
  occurrenceKind: OccurrenceKind;
  movedFromDate?: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  price?: number;
  notes?: string;
  isActive: boolean;
  isCancelled: boolean;
  isOverridden: boolean;
  isCompleted: boolean;
  sourceSession: CalendarSession;
}

export interface SessionDraftInput {
  studentName: string;
  institutionName: string;
  sessionType: SessionType;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  daysOfWeek: DayOfWeek[];
  intervalWeeks: number;
  hasEndDate: boolean;
  endDate?: string;
  extraDates?: ExtraDateEntry[];
  price?: number;
  notes?: string;
}

export interface ConflictCheckResult {
  hasConflict: boolean;
  conflictingOccurrence: MaterializedOccurrence | null;
  title: string | null;
  message: string | null;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<
    Record<
      | 'studentName'
      | 'institutionName'
      | 'date'
      | 'startTime'
      | 'endTime'
      | 'daysOfWeek'
      | 'intervalWeeks'
      | 'endDate'
      | 'price'
      | 'general',
      string
    >
  >;
}

export interface MonthlyStats {
  totalSessions: number;
  oneTimeSessions: number;
  recurringOccurrences: number;
  totalMinutes: number;
  totalHoursLabel: string;
  activeStudents: number;
  activeInstitutions: number;
  monthlyIncome: number;
  pausedCount: number;
}

export type InstitutionColorPresetId =
  | 'palette-red'
  | 'palette-orange'
  | 'palette-yellow'
  | 'palette-green'
  | 'palette-light-blue'
  | 'palette-blue'
  | 'palette-pink'
  | 'palette-purple'
  | 'palette-black'
  | 'institution-a'
  | 'institution-b'
  | 'institution-c'
  | 'private-tutoring'
  | 'other-sessions'
  | 'dusty-rose';

export interface InstitutionColorTheme {
  id: InstitutionColorPresetId;
  label: string;
  bgHex: string;
  textHex: string;
  borderHex: string;
  swatchHex: string;
}

export interface InstitutionProfile {
  key: string;
  name: string;
  colorPresetId: InstitutionColorPresetId;
  customBgHex?: string;
  customTextHex?: string;
  notes?: string;
  defaultFee?: number;
}

export interface CalendarAppStorage {
  version: 2;
  hasMigratedV1: boolean;
  sessions: CalendarSession[];
  institutions: InstitutionProfile[];
}

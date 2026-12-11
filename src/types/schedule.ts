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

export type DurationPreset = '60' | '90' | '120' | 'custom';

export type AppView = 'my-schedule' | 'add-schedule' | 'manage-schedule';

export interface TeachingSession {
  id: string;
  studentName: string;
  institutionName: string;
  day: DayOfWeek;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  durationMinutes: number;
  price?: number;
  notes?: string;
  isActive: boolean;
  createdAt: number;
}

export interface SessionDraftInput {
  studentName: string;
  institutionName: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  price?: number;
  notes?: string;
}

export interface ConflictCheckResult {
  hasConflict: boolean;
  conflictingSession: TeachingSession | null;
  message: string | null;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<
    Record<'studentName' | 'institutionName' | 'day' | 'startTime' | 'endTime' | 'price' | 'general', string>
  >;
}

export interface WeeklyStats {
  totalSessions: number;
  totalMinutes: number;
  totalHoursLabel: string;
  uniqueStudents: number;
  uniqueInstitutions: number;
  inactiveSessions: number;
  totalWeeklyRevenue: number;
}

export interface InstitutionTheme {
  id: string;
  bg: string;
  border: string;
  titleText: string;
  metaText: string;
  swatch: string;
  solidBg: string;
}

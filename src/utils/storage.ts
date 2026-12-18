import {
  CalendarAppStorage,
  CalendarSession,
  DAYS_OF_WEEK,
  InstitutionProfile,
  LegacyTeachingSession,
} from '../types/schedule';
import {
  calculateDurationMinutes,
  isValidDateString,
  isValidTimeString,
  migrateLegacySessionsToCalendar,
  syncInstitutionProfiles,
} from './scheduleLogic';

export const LEGACY_STORAGE_KEY = 'my_teaching_schedule_sessions_v1';
export const CALENDAR_STORAGE_KEY = 'my_teaching_calendar_data_v2';

function isValidLegacyRecord(raw: unknown): raw is LegacyTeachingSession {
  if (!raw || typeof raw !== 'object') return false;
  const item = raw as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.studentName === 'string' &&
    item.studentName.trim().length > 0 &&
    typeof item.institutionName === 'string' &&
    item.institutionName.trim().length > 0 &&
    typeof item.day === 'string' &&
    (DAYS_OF_WEEK as readonly string[]).includes(item.day) &&
    typeof item.startTime === 'string' &&
    isValidTimeString(item.startTime) &&
    typeof item.endTime === 'string' &&
    isValidTimeString(item.endTime) &&
    calculateDurationMinutes(item.startTime, item.endTime) > 0
  );
}

function isValidCalendarSession(raw: unknown): raw is CalendarSession {
  if (!raw || typeof raw !== 'object') return false;
  const item = raw as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.studentName === 'string' &&
    item.studentName.trim().length > 0 &&
    typeof item.institutionName === 'string' &&
    item.institutionName.trim().length > 0 &&
    (item.sessionType === 'one-time' || item.sessionType === 'recurring') &&
    typeof item.date === 'string' &&
    isValidDateString(item.date) &&
    typeof item.startTime === 'string' &&
    isValidTimeString(item.startTime) &&
    typeof item.endTime === 'string' &&
    isValidTimeString(item.endTime) &&
    calculateDurationMinutes(item.startTime, item.endTime) > 0
  );
}

function normalizeCalendarSession(item: CalendarSession): CalendarSession {
  const rawPrice = item.price;
  const validPrice =
    typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice >= 0
      ? Math.round(rawPrice)
      : undefined;

  const validDays = Array.isArray(item.daysOfWeek)
    ? item.daysOfWeek.filter((d) => (DAYS_OF_WEEK as readonly string[]).includes(d))
    : [];

  const validExcluded = Array.isArray(item.excludedDates)
    ? item.excludedDates.filter((d) => typeof d === 'string' && isValidDateString(d))
    : undefined;

  const validExtraDates = Array.isArray(item.extraDates)
    ? item.extraDates
        .filter(
          (e) =>
            e &&
            typeof e === 'object' &&
            typeof e.date === 'string' &&
            isValidDateString(e.date) &&
            typeof e.startTime === 'string' &&
            isValidTimeString(e.startTime) &&
            typeof e.endTime === 'string' &&
            isValidTimeString(e.endTime) &&
            calculateDurationMinutes(e.startTime, e.endTime) > 0,
        )
        .map((e) => ({
          ...e,
          durationMinutes:
            typeof e.durationMinutes === 'number' && e.durationMinutes > 0
              ? e.durationMinutes
              : calculateDurationMinutes(e.startTime, e.endTime),
          kind: e.kind === 'moved' ? ('moved' as const) : ('extra' as const),
          cancelled: Boolean(e.cancelled),
        }))
    : undefined;

  return {
    ...item,
    daysOfWeek: validDays.length > 0 ? validDays : ['Senin'],
    intervalWeeks:
      typeof item.intervalWeeks === 'number' && Number.isFinite(item.intervalWeeks)
        ? Math.max(1, Math.min(12, Math.round(item.intervalWeeks)))
        : 1,
    endDate: item.endDate && isValidDateString(item.endDate) ? item.endDate : undefined,
    excludedDates: validExcluded && validExcluded.length > 0 ? validExcluded : undefined,
    extraDates: validExtraDates && validExtraDates.length > 0 ? validExtraDates : undefined,
    price: validPrice,
    isActive: typeof item.isActive === 'boolean' ? item.isActive : true,
    isCancelled: Boolean(item.isCancelled),
    durationMinutes: calculateDurationMinutes(item.startTime, item.endTime),
  };
}

function readLegacySessions(): LegacyTeachingSession[] {
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidLegacyRecord);
  } catch {
    return [];
  }
}

/**
 * Loads Calendar data cleanly from localStorage, automatically migrating legacy v1
 * weekly schedules into recurring weekly sessions exactly once without duplication or data loss.
 */
export function loadCalendarState(): {
  sessions: CalendarSession[];
  institutions: InstitutionProfile[];
} {
  try {
    const rawV2 = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<CalendarAppStorage>;
      const validSessions = Array.isArray(parsed.sessions)
        ? parsed.sessions.filter(isValidCalendarSession).map(normalizeCalendarSession)
        : [];
      const existingInstitutions = Array.isArray(parsed.institutions) ? parsed.institutions : [];

      // Safety guard: if v2 wasn't marked migrated yet and legacy records exist that aren't in v2
      let finalSessions = validSessions;
      if (!parsed.hasMigratedV1) {
        const legacy = readLegacySessions();
        const existingIds = new Set(validSessions.map((s) => s.id));
        const unmigrated = legacy.filter((l) => !existingIds.has(l.id));
        if (unmigrated.length > 0) {
          finalSessions = [...validSessions, ...migrateLegacySessionsToCalendar(unmigrated)];
        }
      }

      const syncedInstitutions = syncInstitutionProfiles(finalSessions, existingInstitutions);
      return {
        sessions: finalSessions,
        institutions: syncedInstitutions,
      };
    }

    // First run after upgrade: migrate existing v1 schedules without deleting v1 key
    const legacySessions = readLegacySessions();
    const migratedSessions = migrateLegacySessionsToCalendar(legacySessions);
    const syncedInstitutions = syncInstitutionProfiles(migratedSessions, []);

    saveCalendarState(migratedSessions, syncedInstitutions);
    return {
      sessions: migratedSessions,
      institutions: syncedInstitutions,
    };
  } catch {
    return { sessions: [], institutions: [] };
  }
}

export function saveCalendarState(
  sessions: CalendarSession[],
  institutions: InstitutionProfile[],
): void {
  try {
    const payload: CalendarAppStorage = {
      version: 2,
      hasMigratedV1: true,
      sessions,
      institutions,
    };
    window.localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

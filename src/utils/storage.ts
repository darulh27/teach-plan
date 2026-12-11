import { DAYS_OF_WEEK, TeachingSession } from '../types/schedule';
import { calculateDurationMinutes, isValidTimeString } from './scheduleLogic';

export const STORAGE_KEY = 'my_teaching_schedule_sessions_v1';

function isValidSessionRecord(raw: unknown): raw is TeachingSession {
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

export function loadSavedSessions(): TeachingSession[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSessionRecord).map((item) => {
      const rawPrice = (item as { price?: unknown }).price;
      const validPrice =
        typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice >= 0
          ? Math.round(rawPrice)
          : undefined;
      return {
        ...item,
        price: validPrice,
        isActive: typeof (item as { isActive?: unknown }).isActive === 'boolean' ? item.isActive : true,
        durationMinutes: calculateDurationMinutes(item.startTime, item.endTime),
      };
    });
  } catch {
    return [];
  }
}

export function saveSessions(sessions: TeachingSession[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

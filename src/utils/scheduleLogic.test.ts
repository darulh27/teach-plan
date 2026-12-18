import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySingleOccurrenceOverride,
  buildMonthCalendarGrid,
  calculateDurationMinutes,
  calculateEndTime,
  computeMonthlyStats,
  createCalendarSessionFromDraft,
  excludeSingleOccurrence,
  expandSessionsInRange,
  findCalendarConflict,
  formatRupiah,
  migrateLegacySessionsToCalendar,
  parsePriceInput,
  resolveInstitutionColors,
  syncInstitutionProfiles,
  validateSessionInput,
} from './scheduleLogic';
import { CalendarSession, LegacyTeachingSession } from '../types/schedule';

function makeCalendarSession(overrides: Partial<CalendarSession> = {}): CalendarSession {
  const startTime = overrides.startTime ?? '15:00';
  const endTime = overrides.endTime ?? '16:30';
  return {
    id: overrides.id ?? 's1',
    studentName: overrides.studentName ?? 'Raka Pratama',
    institutionName: overrides.institutionName ?? 'Bintang Pelajar',
    sessionType: overrides.sessionType ?? 'one-time',
    date: overrides.date ?? '2026-12-21',
    startTime,
    endTime,
    durationMinutes: overrides.durationMinutes ?? calculateDurationMinutes(startTime, endTime),
    daysOfWeek: overrides.daysOfWeek ?? ['Senin'],
    intervalWeeks: overrides.intervalWeeks ?? 1,
    endDate: overrides.endDate,
    excludedDates: overrides.excludedDates,
    overrides: overrides.overrides,
    price: overrides.price,
    notes: overrides.notes,
    isActive: overrides.isActive ?? true,
    isCancelled: overrides.isCancelled ?? false,
    createdAt: overrides.createdAt ?? 1000,
  };
}

test('legacy v1 weekly sessions migrate losslessly into recurring weekly calendar sessions', () => {
  const legacy: LegacyTeachingSession[] = [
    {
      id: 'leg-1',
      studentName: 'Raka Pratama',
      institutionName: 'Bintang Pelajar',
      day: 'Senin',
      startTime: '15:00',
      endTime: '16:30',
      durationMinutes: 90,
      price: 150000,
      notes: 'Math',
      isActive: true,
      createdAt: new Date(2026, 11, 11).getTime(),
    },
    {
      id: 'leg-2',
      studentName: 'Tono Libur',
      institutionName: 'Kumon',
      day: 'Rabu',
      startTime: '16:00',
      endTime: '17:00',
      durationMinutes: 60,
      price: 100000,
      isActive: false,
      createdAt: new Date(2026, 11, 11).getTime(),
    },
  ];

  const migrated = migrateLegacySessionsToCalendar(legacy);
  assert.equal(migrated.length, 2);
  assert.equal(migrated[0].sessionType, 'recurring');
  assert.deepEqual(migrated[0].daysOfWeek, ['Senin']);
  assert.equal(migrated[0].intervalWeeks, 1);
  assert.equal(migrated[0].date, '2026-12-01');
  assert.equal(migrated[0].price, 150000);
  assert.equal(migrated[0].isActive, true);
  assert.equal(migrated[1].isActive, false);
  assert.equal(migrated[1].id, 'leg-2');
});

test('one-time sessions appear only on their selected date and do not repeat', () => {
  const dec20 = makeCalendarSession({
    id: 'one-1',
    sessionType: 'one-time',
    date: '2026-12-20',
    startTime: '10:00',
    endTime: '11:30',
  });
  const dec27 = makeCalendarSession({
    id: 'one-2',
    sessionType: 'one-time',
    date: '2026-12-27',
    startTime: '10:00',
    endTime: '11:30',
  });

  const occs = expandSessionsInRange([dec20, dec27], '2026-12-01', '2027-01-31');
  assert.deepEqual(
    occs.map((o) => o.date),
    ['2026-12-20', '2026-12-27'],
  );
});

test('recurring sessions expand across multiple months with multi-day, custom intervals, end dates, and single-occurrence overrides', () => {
  // Dec 7, 2026 is a Monday. Every 2 weeks on Mon & Wed until Dec 25, 2026:
  // Week 0 (Dec 7..13): Dec 7 (Mon), Dec 9 (Wed)
  // Week 2 (Dec 21..27): Dec 21 (Mon), Dec 23 (Wed)
  let recurring = makeCalendarSession({
    id: 'rec-1',
    sessionType: 'recurring',
    date: '2026-12-07',
    daysOfWeek: ['Senin', 'Rabu'],
    intervalWeeks: 2,
    endDate: '2026-12-25',
    startTime: '16:00',
    endTime: '17:30',
    price: 175000,
  });

  const initial = expandSessionsInRange([recurring], '2026-12-01', '2027-01-31');
  assert.deepEqual(
    initial.map((o) => o.date),
    ['2026-12-07', '2026-12-09', '2026-12-21', '2026-12-23'],
  );

  // Edit only Dec 9 time
  recurring = applySingleOccurrenceOverride(recurring, '2026-12-09', {
    startTime: '18:00',
    endTime: '19:00',
    durationMinutes: 60,
  });
  // Delete only Dec 21 occurrence
  recurring = excludeSingleOccurrence(recurring, '2026-12-21');

  const afterMutations = expandSessionsInRange([recurring], '2026-12-01', '2026-12-31');
  assert.deepEqual(
    afterMutations.map((o) => `${o.date}:${o.startTime}`),
    ['2026-12-07:16:00', '2026-12-09:18:00', '2026-12-23:16:00'],
  );
});

test('conflict detection catches overlaps between one-time and recurring sessions across dates', () => {
  const recurringMon = makeCalendarSession({
    id: 'rec-mon',
    studentName: 'Raka Pratama',
    institutionName: 'Bintang Pelajar',
    sessionType: 'recurring',
    date: '2026-12-07',
    daysOfWeek: ['Senin'],
    intervalWeeks: 1,
    startTime: '16:00',
    endTime: '17:30',
  });

  // One-time session on Monday Jan 4, 2027 overlapping 17:00-18:00
  const oneTimeOverlap = makeCalendarSession({
    id: 'cand-1',
    studentName: 'Dina',
    sessionType: 'one-time',
    date: '2027-01-04',
    startTime: '17:00',
    endTime: '18:00',
  });

  const conflict1 = findCalendarConflict(oneTimeOverlap, [recurringMon]);
  assert.equal(conflict1.hasConflict, true);
  assert.equal(conflict1.title, 'Schedule Conflict Detected!');
  assert.ok(conflict1.message?.includes('Raka Pratama'));
  assert.ok(conflict1.message?.includes('16:00 to 17:30'));

  // Recurring session on Mondays starting next month overlapping existing one-time session
  const futureOneTime = makeCalendarSession({
    id: 'one-jan11',
    studentName: 'Nadia Putri',
    sessionType: 'one-time',
    date: '2027-01-11', // Monday
    startTime: '19:00',
    endTime: '20:30',
  });

  const candidateRecurring = makeCalendarSession({
    id: 'cand-rec',
    studentName: 'Bima',
    sessionType: 'recurring',
    date: '2026-12-21', // Monday
    daysOfWeek: ['Senin'],
    intervalWeeks: 1,
    startTime: '19:30',
    endTime: '21:00',
  });

  const conflict2 = findCalendarConflict(candidateRecurring, [futureOneTime]);
  assert.equal(conflict2.hasConflict, true);
  assert.equal(conflict2.conflictingOccurrence?.date, '2027-01-11');

  // Back-to-back allowed
  const adjacent = makeCalendarSession({
    id: 'cand-adj',
    sessionType: 'one-time',
    date: '2026-12-21',
    startTime: '17:30',
    endTime: '19:00',
  });
  assert.equal(findCalendarConflict(adjacent, [recurringMon]).hasConflict, false);
});

test('monthly statistics strictly count occurrences within the selected month and combine one-time + recurring', () => {
  const sessions: CalendarSession[] = [
    // Mondays in Dec 2026 starting Dec 21 -> Dec 21, Dec 28 (2 occurrences in Dec, more in Jan)
    makeCalendarSession({
      id: 'rec-dec21',
      studentName: 'Raka',
      institutionName: 'Bintang Pelajar',
      sessionType: 'recurring',
      date: '2026-12-21',
      daysOfWeek: ['Senin'],
      intervalWeeks: 1,
      startTime: '16:00',
      endTime: '17:30',
      price: 150000,
    }),
    // One-time Dec 20
    makeCalendarSession({
      id: 'one-dec20',
      studentName: 'Dina',
      institutionName: 'Kumon',
      sessionType: 'one-time',
      date: '2026-12-20',
      startTime: '10:00',
      endTime: '12:00',
      price: 200000,
    }),
    // One-time Jan 5 (should NOT be counted in December)
    makeCalendarSession({
      id: 'one-jan5',
      studentName: 'Bima',
      institutionName: 'Privat Mandiri',
      sessionType: 'one-time',
      date: '2027-01-05',
      startTime: '14:00',
      endTime: '15:00',
      price: 120000,
    }),
    // Paused holiday session (excluded from active monthly stats)
    makeCalendarSession({
      id: 'paused-1',
      studentName: 'Tono',
      institutionName: 'Kumon',
      sessionType: 'recurring',
      date: '2026-12-01',
      daysOfWeek: ['Selasa'],
      isActive: false,
      price: 100000,
    }),
  ];

  const decStats = computeMonthlyStats(sessions, 2026, 12);
  assert.equal(decStats.totalSessions, 3); // Dec 20, Dec 21, Dec 28
  assert.equal(decStats.oneTimeSessions, 1);
  assert.equal(decStats.recurringOccurrences, 2);
  assert.equal(decStats.totalMinutes, 90 * 2 + 120);
  assert.equal(decStats.totalHoursLabel, '5 hrs');
  assert.equal(decStats.activeStudents, 2);
  assert.equal(decStats.activeInstitutions, 2);
  assert.equal(decStats.monthlyIncome, 150000 * 2 + 200000);
  assert.equal(decStats.pausedCount, 1);

  // In January 2027: Mondays Jan 4, 11, 18, 25 (4 recurring) + Jan 5 (1 one-time) = 5 sessions
  const janStats = computeMonthlyStats(sessions, 2027, 1);
  assert.equal(janStats.totalSessions, 5);
  assert.equal(janStats.monthlyIncome, 150000 * 4 + 120000);
});

test('month grid starts Monday-first and institution colors sync & customize', () => {
  const decGrid = buildMonthCalendarGrid(2026, 12);
  // Dec 1, 2026 is Tuesday -> Monday Nov 30 is cell 0
  assert.equal(decGrid[0].date, '2026-11-30');
  assert.equal(decGrid[0].isCurrentMonth, false);
  assert.equal(decGrid[1].date, '2026-12-01');
  assert.equal(decGrid[1].isCurrentMonth, true);
  assert.equal(decGrid[5].isWeekend, true); // Sat Dec 5
  assert.equal(decGrid[6].isWeekend, true); // Sun Dec 6

  const s1 = createCalendarSessionFromDraft({
    studentName: 'Sinta',
    institutionName: 'Privat Mandiri',
    sessionType: 'one-time',
    date: '2026-12-22',
    startTime: '14:00',
    endTime: calculateEndTime('14:00', 90),
    daysOfWeek: ['Selasa'],
    intervalWeeks: 1,
    hasEndDate: false,
    price: parsePriceInput('150.000'),
  });
  assert.equal(s1.endTime, '15:30');
  assert.equal(formatRupiah(s1.price!), 'Rp 150.000');

  const profiles = syncInstitutionProfiles([s1], []);
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].colorPresetId, 'private-tutoring');
  const resolved = resolveInstitutionColors('Privat Mandiri', profiles);
  assert.equal(resolved.bgHex, '#E9DFF0');
  assert.equal(resolved.textHex, '#68517B');

  const invalidForm = validateSessionInput({
    studentName: '',
    institutionName: 'Kumon',
    sessionType: 'recurring',
    date: '2026-12-22',
    startTime: '14:00',
    endTime: '13:00',
    daysOfWeek: [],
    intervalWeeks: 1,
    hasEndDate: true,
    endDate: '2026-12-01',
    price: -100,
  });
  assert.equal(invalidForm.valid, false);
  assert.ok(invalidForm.errors.studentName);
  assert.ok(invalidForm.errors.endTime);
  assert.ok(invalidForm.errors.daysOfWeek);
  assert.ok(invalidForm.errors.endDate);
  assert.ok(invalidForm.errors.price);
});

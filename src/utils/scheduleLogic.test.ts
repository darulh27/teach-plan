import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addExtraDateToSession,
  applySingleOccurrenceOverride,
  buildMonthCalendarGrid,
  calculateDurationMinutes,
  calculateEndTime,
  cancelSingleOccurrence,
  checkOccurrenceDateConflict,
  computeMonthlyStats,
  createCalendarSessionFromDraft,
  deleteInstitutionWithStrategy,
  editInstitutionAndSyncSessions,
  excludeSingleOccurrence,
  expandSessionsInRange,
  findCalendarConflict,
  formatRupiah,
  hasOccurrenceOnDate,
  migrateLegacySessionsToCalendar,
  moveSessionOccurrence,
  parsePriceInput,
  resolveInstitutionColors,
  restoreSingleOccurrence,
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
    extraDates: overrides.extraDates,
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
  assert.equal(conflict1.title, 'Jadwal Bentrok Terdeteksi!');
  assert.ok(conflict1.message?.includes('Raka Pratama'));
  assert.ok(conflict1.message?.includes('16:00–17:30'));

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
  assert.equal(decStats.totalHoursLabel, '5 jam');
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
  assert.equal(resolved.bgHex, '#F3EAFF');
  assert.equal(resolved.textHex, '#511C88');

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

test('recurring individual dates: add extra date, move occurrence, cancel & restore, and prevent duplicates/conflicts', () => {
  // Saturdays 13:00-14:00 starting Dec 19, 2026 -> Dec 19, Dec 26, Jan 2
  let satSeries = makeCalendarSession({
    id: 'sat-1',
    studentName: 'Budi',
    institutionName: 'Bintang Pelajar',
    sessionType: 'recurring',
    date: '2026-12-19',
    daysOfWeek: ['Sabtu'],
    intervalWeeks: 1,
    startTime: '13:00',
    endTime: '14:00',
    price: 150000,
  });

  // Duplicate check prevents adding an extra date on Dec 26 (already a Saturday)
  assert.equal(hasOccurrenceOnDate(satSeries, '2026-12-26').exists, true);
  assert.equal(hasOccurrenceOnDate(satSeries, '2026-12-22').exists, false);

  // 1. Add an extra Tuesday date (2026-12-22) inheriting default time 13:00-14:00
  satSeries = addExtraDateToSession(satSeries, {
    date: '2026-12-22',
    startTime: satSeries.startTime,
    endTime: satSeries.endTime,
  });

  const withExtra = expandSessionsInRange([satSeries], '2026-12-19', '2027-01-03');
  assert.deepEqual(
    withExtra.map((o) => `${o.date}:${o.occurrenceKind}:${o.startTime}`),
    [
      '2026-12-19:regular:13:00',
      '2026-12-22:extra:13:00',
      '2026-12-26:regular:13:00',
      '2027-01-02:regular:13:00',
    ],
  );

  // 2. Move Saturday Dec 26 -> Wednesday Dec 23 at 15:00-16:00
  satSeries = moveSessionOccurrence(satSeries, '2026-12-26', {
    date: '2026-12-23',
    startTime: '15:00',
    endTime: '16:00',
  });

  const afterMove = expandSessionsInRange([satSeries], '2026-12-19', '2027-01-03');
  assert.deepEqual(
    afterMove.map((o) => `${o.date}:${o.occurrenceKind}:${o.startTime}:${o.movedFromDate ?? ''}`),
    [
      '2026-12-19:regular:13:00:',
      '2026-12-22:extra:13:00:',
      '2026-12-23:moved:15:00:2026-12-26',
      '2027-01-02:regular:13:00:',
    ],
  );
  // Original Dec 26 no longer appears
  assert.equal(afterMove.some((o) => o.date === '2026-12-26'), false);

  // 3. Cancel Dec 19 without deleting series, then restore it
  satSeries = cancelSingleOccurrence(satSeries, '2026-12-19');
  const afterCancelActive = expandSessionsInRange([satSeries], '2026-12-19', '2027-01-03');
  assert.equal(afterCancelActive.some((o) => o.date === '2026-12-19'), false);

  const afterCancelAll = expandSessionsInRange([satSeries], '2026-12-19', '2027-01-03', {
    includeInactiveOrCancelled: true,
  });
  const cancelledItem = afterCancelAll.find((o) => o.date === '2026-12-19');
  assert.equal(cancelledItem?.isCancelled, true);

  satSeries = restoreSingleOccurrence(satSeries, '2026-12-19');
  const afterRestore = expandSessionsInRange([satSeries], '2026-12-19', '2027-01-03');
  assert.equal(afterRestore.some((o) => o.date === '2026-12-19' && !o.isCancelled), true);

  // 4. Conflict detection catches overlap when adding/moving onto occupied slot
  const other = makeCalendarSession({
    id: 'other-1',
    studentName: 'Siti',
    sessionType: 'one-time',
    date: '2026-12-24',
    startTime: '14:30',
    endTime: '16:00',
  });
  const conflict = checkOccurrenceDateConflict(
    satSeries.id,
    '2026-12-24',
    '15:00',
    '16:00',
    [satSeries, other],
    { ignoreSelfDate: '2026-12-23' },
  );
  assert.equal(conflict.hasConflict, true);
  assert.ok(conflict.message?.includes('Siti'));

  // 5. Paused session stays hidden from active calendar, without falsely marking occurrences as cancelled
  const pausedSeries: CalendarSession = { ...satSeries, isActive: false };
  assert.equal(expandSessionsInRange([pausedSeries], '2026-12-19', '2027-01-03').length, 0);
  const pausedManaged = expandSessionsInRange([pausedSeries], '2026-12-19', '2027-01-03', {
    includeInactiveOrCancelled: true,
  });
  assert.equal(pausedManaged.every((o) => !o.isCancelled), true);
});

test('non-recurring sessions support adding, detecting conflicts on, moving, and deleting extraDates without weekly repetition', () => {
  let oneTime = createCalendarSessionFromDraft({
    studentName: '9 SMP Adin',
    institutionName: 'Privat Fokus',
    sessionType: 'one-time',
    date: '2026-12-23',
    startTime: '16:00',
    endTime: '17:30',
    daysOfWeek: ['Rabu'],
    intervalWeeks: 1,
    hasEndDate: false,
    extraDates: [
      {
        date: '2026-12-29',
        startTime: '16:00',
        endTime: '17:30',
        durationMinutes: 90,
        kind: 'extra',
      },
    ],
  });

  // Add another extra date
  oneTime = addExtraDateToSession(oneTime, {
    date: '2027-01-03',
    startTime: '10:00',
    endTime: '11:30',
  });

  const occs = expandSessionsInRange([oneTime], '2026-12-01', '2027-01-31');
  assert.deepEqual(
    occs.map((o) => `${o.date}:${o.startTime}`),
    ['2026-12-23:16:00', '2026-12-29:16:00', '2027-01-03:10:00'],
  );

  // Conflict check catches overlap on an extra date of a one-time session
  const overlapping = makeCalendarSession({
    id: 'overlap-extra',
    studentName: 'Siswa Lain',
    sessionType: 'one-time',
    date: '2026-12-29',
    startTime: '17:00',
    endTime: '18:00',
  });
  assert.equal(findCalendarConflict(overlapping, [oneTime]).hasConflict, true);

  // Move Dec 29 extra date to Dec 30
  oneTime = moveSessionOccurrence(oneTime, '2026-12-29', {
    date: '2026-12-30',
    startTime: '15:00',
    endTime: '16:30',
  });
  // Delete Jan 3 extra date
  oneTime = excludeSingleOccurrence(oneTime, '2027-01-03');

  const afterMoveAndDelete = expandSessionsInRange([oneTime], '2026-12-01', '2027-01-31');
  assert.deepEqual(
    afterMoveAndDelete.map((o) => `${o.date}:${o.startTime}`),
    ['2026-12-23:16:00', '2026-12-30:15:00'],
  );
});

test('editInstitutionAndSyncSessions renames profile, syncs sessions/overrides/extraDates, and validates empty or duplicate names', () => {
  const institutions = [
    { key: 'asshofi', name: 'Asshofi', colorPresetId: 'palette-light-blue' as const, notes: 'Lama' },
    { key: 'mandiri', name: 'Mandiri', colorPresetId: 'palette-green' as const },
  ];
  const sessions: CalendarSession[] = [
    makeCalendarSession({
      id: 's-asshofi',
      studentName: 'Hanan',
      institutionName: 'Asshofi',
      overrides: {
        '2026-12-24': { institutionName: 'asshofi', startTime: '20:00' },
      },
      extraDates: [
        {
          date: '2026-12-29',
          startTime: '18:00',
          endTime: '19:30',
          durationMinutes: 90,
          institutionName: 'Asshofi',
          kind: 'extra',
        },
      ],
    }),
    makeCalendarSession({
      id: 's-mandiri',
      studentName: 'Raka',
      institutionName: 'Mandiri',
    }),
  ];

  // Empty name rejected
  const emptyRes = editInstitutionAndSyncSessions(
    'asshofi',
    { ...institutions[0], name: '   ' },
    institutions,
    sessions,
  );
  assert.equal(emptyRes.ok, false);
  assert.ok(emptyRes.error);

  // Duplicate name rejected
  const dupRes = editInstitutionAndSyncSessions(
    'asshofi',
    { ...institutions[0], name: 'MANDIRI' },
    institutions,
    sessions,
  );
  assert.equal(dupRes.ok, false);
  assert.ok(dupRes.error);

  // Valid rename + color + notes update
  const okRes = editInstitutionAndSyncSessions(
    'asshofi',
    {
      key: 'asshofi',
      name: 'Les Cerdas',
      colorPresetId: 'palette-orange',
      customBgHex: '#FFE8CC',
      customTextHex: '#9A3412',
      notes: 'Koordinator Bu Rina',
    },
    institutions,
    sessions,
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.institutions.some((i) => i.key === 'asshofi'), false);
  const renamed = okRes.institutions.find((i) => i.key === 'les cerdas');
  assert.ok(renamed);
  assert.equal(renamed.name, 'Les Cerdas');
  assert.equal(renamed.customBgHex, '#FFE8CC');
  assert.equal(renamed.customTextHex, '#9A3412');
  assert.equal(renamed.notes, 'Koordinator Bu Rina');

  const updatedSession = okRes.sessions.find((s) => s.id === 's-asshofi')!;
  assert.equal(updatedSession.institutionName, 'Les Cerdas');
  assert.equal(updatedSession.overrides?.['2026-12-24']?.institutionName, 'Les Cerdas');
  assert.equal(updatedSession.extraDates?.[0]?.institutionName, 'Les Cerdas');
  // Unrelated session untouched
  assert.equal(okRes.sessions.find((s) => s.id === 's-mandiri')?.institutionName, 'Mandiri');
});

test('deleteInstitutionWithStrategy handles empty delete, reassign existing/new, invalid reassign, and delete-all', () => {
  const institutions = [
    { key: 'kosong', name: 'Kosong', colorPresetId: 'palette-orange' as const },
    { key: 'asshofi', name: 'Asshofi', colorPresetId: 'palette-light-blue' as const },
    { key: 'mandiri', name: 'Mandiri', colorPresetId: 'palette-green' as const },
  ];
  const sessions: CalendarSession[] = [
    makeCalendarSession({
      id: 's1',
      studentName: 'Hanan',
      institutionName: 'Asshofi',
      overrides: {
        '2026-12-24': { institutionName: 'Asshofi', startTime: '20:00' },
      },
      extraDates: [
        {
          date: '2026-12-29',
          startTime: '18:00',
          endTime: '19:30',
          durationMinutes: 90,
          institutionName: 'Asshofi',
          kind: 'extra',
        },
      ],
    }),
    makeCalendarSession({ id: 's2', studentName: 'Raka', institutionName: 'Mandiri' }),
  ];

  // Empty delete succeeds for 0-session institution
  const emptyDel = deleteInstitutionWithStrategy('kosong', { mode: 'empty' }, institutions, sessions);
  assert.equal(emptyDel.ok, true);
  assert.equal(emptyDel.affectedCount, 0);
  assert.equal(emptyDel.institutions.some((i) => i.key === 'kosong'), false);

  // Empty delete rejects institution with sessions
  const emptyDelFail = deleteInstitutionWithStrategy('asshofi', { mode: 'empty' }, institutions, sessions);
  assert.equal(emptyDelFail.ok, false);

  // Reassign rejects empty or self target
  assert.equal(
    deleteInstitutionWithStrategy('asshofi', { mode: 'reassign', targetName: '  ' }, institutions, sessions).ok,
    false,
  );
  assert.equal(
    deleteInstitutionWithStrategy('asshofi', { mode: 'reassign', targetName: 'asshofi' }, institutions, sessions).ok,
    false,
  );

  // Reassign to existing institution (preserving existing name casing)
  const reassignExisting = deleteInstitutionWithStrategy(
    'asshofi',
    { mode: 'reassign', targetName: 'mandiri' },
    institutions,
    sessions,
  );
  assert.equal(reassignExisting.ok, true);
  assert.equal(reassignExisting.affectedCount, 1);
  assert.equal(reassignExisting.targetName, 'Mandiri');
  assert.equal(reassignExisting.institutions.some((i) => i.key === 'asshofi'), false);
  const movedS1 = reassignExisting.sessions.find((s) => s.id === 's1')!;
  assert.equal(movedS1.institutionName, 'Mandiri');
  assert.equal(movedS1.overrides?.['2026-12-24']?.institutionName, 'Mandiri');
  assert.equal(movedS1.extraDates?.[0]?.institutionName, 'Mandiri');

  // Reassign to a brand-new institution name auto-creates its profile
  const reassignNew = deleteInstitutionWithStrategy(
    'asshofi',
    { mode: 'reassign', targetName: 'Privat Baru' },
    institutions,
    sessions,
  );
  assert.equal(reassignNew.ok, true);
  assert.equal(reassignNew.institutions.some((i) => i.key === 'asshofi'), false);
  assert.equal(reassignNew.institutions.some((i) => i.key === 'privat baru' && i.name === 'Privat Baru'), true);
  assert.equal(reassignNew.sessions.find((s) => s.id === 's1')?.institutionName, 'Privat Baru');

  // Delete-all removes institution and all linked sessions
  const deleteAll = deleteInstitutionWithStrategy('asshofi', { mode: 'delete-all' }, institutions, sessions);
  assert.equal(deleteAll.ok, true);
  assert.equal(deleteAll.affectedCount, 1);
  assert.equal(deleteAll.institutions.some((i) => i.key === 'asshofi'), false);
  assert.deepEqual(
    deleteAll.sessions.map((s) => s.id),
    ['s2'],
  );
});



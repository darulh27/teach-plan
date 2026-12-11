import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInstitutionColorMap,
  calculateDurationMinutes,
  calculateEndTime,
  computeTimetableHourRange,
  computeWeeklyStats,
  createSessionFromDraft,
  doTimeRangesOverlap,
  findScheduleConflict,
  formatDurationLabel,
  formatRupiah,
  minutesToTime,
  parsePriceInput,
  sortSessionsChronologically,
  timeToMinutes,
  validateSessionInput,
} from './scheduleLogic';
import { TeachingSession } from '../types/schedule';

function makeSession(overrides: Partial<TeachingSession> = {}): TeachingSession {
  const startTime = overrides.startTime ?? '15:00';
  const endTime = overrides.endTime ?? '16:30';
  return {
    id: overrides.id ?? 's1',
    studentName: overrides.studentName ?? 'Raka Pratama',
    institutionName: overrides.institutionName ?? 'Bintang Pelajar',
    day: overrides.day ?? 'Senin',
    startTime,
    endTime,
    durationMinutes: overrides.durationMinutes ?? calculateDurationMinutes(startTime, endTime),
    price: overrides.price,
    notes: overrides.notes,
    isActive: overrides.isActive ?? true,
    createdAt: overrides.createdAt ?? 1000,
  };
}

test('time conversion and end time calculation work accurately', () => {
  assert.equal(timeToMinutes('08:30'), 510);
  assert.equal(minutesToTime(510), '08:30');
  assert.equal(calculateEndTime('15:00', 90), '16:30');
  assert.equal(calculateEndTime('22:30', 120), '23:59');
  assert.equal(calculateDurationMinutes('09:00', '10:30'), 90);
  assert.equal(formatDurationLabel(60), '1 jam');
  assert.equal(formatDurationLabel(90), '1,5 jam');
  assert.equal(formatDurationLabel(120), '2 jam');
  assert.equal(formatDurationLabel(75), '1 jam 15 mnt');
});

test('validation rejects missing fields or invalid time ranges', () => {
  const invalidEmpty = validateSessionInput({
    studentName: '  ',
    institutionName: '',
    day: 'Senin',
    startTime: '10:00',
    endTime: '11:00',
  });
  assert.equal(invalidEmpty.valid, false);
  assert.ok(invalidEmpty.errors.studentName);
  assert.ok(invalidEmpty.errors.institutionName);

  const invalidEnd = validateSessionInput({
    studentName: 'Budi',
    institutionName: 'Kumon',
    day: 'Selasa',
    startTime: '14:00',
    endTime: '13:00',
  });
  assert.equal(invalidEnd.valid, false);
  assert.ok(invalidEnd.errors.endTime);

  const valid = validateSessionInput({
    studentName: 'Budi',
    institutionName: 'Kumon',
    day: 'Selasa',
    startTime: '14:00',
    endTime: '15:30',
  });
  assert.equal(valid.valid, true);
});

test('overlap detection allows back-to-back sessions and flags overlaps', () => {
  // Back-to-back does NOT overlap
  assert.equal(doTimeRangesOverlap('15:00', '16:30', '16:30', '18:00'), false);
  assert.equal(doTimeRangesOverlap('16:30', '18:00', '15:00', '16:30'), false);

  // Partial overlap
  assert.equal(doTimeRangesOverlap('15:00', '16:30', '16:00', '17:00'), true);
  // Contained inside
  assert.equal(doTimeRangesOverlap('14:00', '18:00', '15:00', '16:00'), true);
  // Exact match
  assert.equal(doTimeRangesOverlap('15:00', '16:30', '15:00', '16:30'), true);
});

test('findScheduleConflict returns exact message and conflicting session', () => {
  const existing = [
    makeSession({
      id: 'existing-1',
      studentName: 'Raka Pratama',
      institutionName: 'Bintang Pelajar',
      day: 'Senin',
      startTime: '15:00',
      endTime: '16:30',
    }),
  ];

  // Different day -> no conflict
  const differentDay = findScheduleConflict(
    { day: 'Selasa', startTime: '15:00', endTime: '16:30' },
    existing,
  );
  assert.equal(differentDay.hasConflict, false);

  // Adjacent on same day -> no conflict
  const adjacent = findScheduleConflict(
    { day: 'Senin', startTime: '16:30', endTime: '17:30' },
    existing,
  );
  assert.equal(adjacent.hasConflict, false);

  // Overlap on same day -> conflict!
  const overlap = findScheduleConflict(
    { day: 'Senin', startTime: '16:00', endTime: '17:00' },
    existing,
  );
  assert.equal(overlap.hasConflict, true);
  assert.equal(overlap.conflictingSession?.id, 'existing-1');
  assert.equal(
    overlap.message,
    'Jadwal bentrok! Kamu sudah memiliki sesi mengajar dengan Raka Pratama pada hari dan waktu tersebut.',
  );

  // Exclude self when editing -> no conflict
  const editSelf = findScheduleConflict(
    { day: 'Senin', startTime: '15:00', endTime: '16:30' },
    existing,
    'existing-1',
  );
  assert.equal(editSelf.hasConflict, false);

  // Inactive (non-aktif/libur) session does not block new schedule
  const inactiveExisting = [makeSession({ id: 'paused-1', day: 'Senin', startTime: '15:00', endTime: '16:30', isActive: false })];
  const withInactive = findScheduleConflict(
    { day: 'Senin', startTime: '15:00', endTime: '16:30' },
    inactiveExisting,
  );
  assert.equal(withInactive.hasConflict, false);
});

test('computeWeeklyStats aggregates active sessions, revenue, and tracks inactive count', () => {
  const sessions = [
    makeSession({ id: '1', studentName: 'Raka', institutionName: 'Bintang Pelajar', startTime: '15:00', endTime: '16:30', price: 150000, isActive: true }),
    makeSession({ id: '2', studentName: 'Dina', institutionName: 'Kumon', day: 'Rabu', startTime: '10:00', endTime: '12:00', price: 200000, isActive: true }),
    makeSession({ id: '3', studentName: 'Raka', institutionName: 'bintang pelajar', day: 'Jumat', startTime: '13:00', endTime: '14:00', isActive: true }),
    makeSession({ id: '4', studentName: 'Tono', institutionName: 'Ruangguru', day: 'Sabtu', startTime: '09:00', endTime: '11:00', price: 175000, isActive: false }),
  ];

  const stats = computeWeeklyStats(sessions);
  assert.equal(stats.totalSessions, 3);
  assert.equal(stats.totalMinutes, 90 + 120 + 60);
  assert.equal(stats.totalHoursLabel, '4,5 jam');
  assert.equal(stats.uniqueStudents, 2);
  assert.equal(stats.uniqueInstitutions, 2);
  assert.equal(stats.inactiveSessions, 1);
  assert.equal(stats.totalWeeklyRevenue, 350000);
});

test('price parsing, formatting, and validation handle valid and negative amounts', () => {
  assert.equal(parsePriceInput('150.000'), 150000);
  assert.equal(parsePriceInput(''), undefined);
  assert.equal(formatRupiah(150000), 'Rp 150.000');

  const negativeValidation = validateSessionInput({
    studentName: 'Budi',
    institutionName: 'Kumon',
    day: 'Senin',
    startTime: '14:00',
    endTime: '15:00',
    price: -5000,
  });
  assert.equal(negativeValidation.valid, false);
  assert.ok(negativeValidation.errors.price);

  const createdWithPrice = createSessionFromDraft({
    studentName: 'Budi',
    institutionName: 'Kumon',
    day: 'Senin',
    startTime: '14:00',
    endTime: '15:00',
    price: 125000,
  });
  assert.equal(createdWithPrice.price, 125000);
});

test('institution color map assigns distinct colors consistently', () => {
  const sessions = [
    makeSession({ id: '1', institutionName: 'Bintang Pelajar' }),
    makeSession({ id: '2', institutionName: 'Kumon' }),
    makeSession({ id: '3', institutionName: 'bintang pelajar' }),
  ];
  const colorMap = buildInstitutionColorMap(sessions);
  assert.equal(colorMap.size, 2);
  const bpTheme = colorMap.get('bintang pelajar')?.theme.id;
  const kumonTheme = colorMap.get('kumon')?.theme.id;
  assert.ok(bpTheme);
  assert.ok(kumonTheme);
  assert.notEqual(bpTheme, kumonTheme);
});

test('timetable hour range focuses on scheduled hours without forced 08:00 start', () => {
  // Afternoon/evening schedule starting at 14:00 -> starts at 14, ends at 21
  const afternoonSessions = [
    makeSession({ id: '1', day: 'Senin', startTime: '14:00', endTime: '15:30' }),
    makeSession({ id: '2', day: 'Jumat', startTime: '18:30', endTime: '20:30' }),
  ];
  assert.deepEqual(computeTimetableHourRange(afternoonSessions), {
    startHour: 14,
    endHour: 21,
  });

  // Late evening session starting at 19:00 -> capped at 22:00 for downward padding
  const lateSessions = [
    makeSession({ id: '3', day: 'Rabu', startTime: '19:00', endTime: '21:00' }),
  ];
  assert.deepEqual(computeTimetableHourRange(lateSessions), {
    startHour: 19,
    endHour: 22,
  });

  // Session starting at 06:30 and ending at 22:00
  const fullSessions = [
    makeSession({ id: '1', day: 'Jumat', startTime: '19:00', endTime: '22:00' }),
    makeSession({ id: '2', day: 'Senin', startTime: '06:30', endTime: '08:00' }),
  ];
  assert.deepEqual(computeTimetableHourRange(fullSessions), {
    startHour: 6,
    endHour: 22,
  });

  const sorted = sortSessionsChronologically(fullSessions);
  assert.equal(sorted[0].day, 'Senin');
  assert.equal(sorted[1].day, 'Jumat');

  const created = createSessionFromDraft({
    studentName: '  Sinta  ',
    institutionName: '  Privat Mandiri ',
    day: 'Sabtu',
    startTime: '09:00',
    endTime: '11:00',
    notes: '  Persiapan UTBK ',
  });
  assert.equal(created.studentName, 'Sinta');
  assert.equal(created.institutionName, 'Privat Mandiri');
  assert.equal(created.durationMinutes, 120);
  assert.equal(created.notes, 'Persiapan UTBK');
});

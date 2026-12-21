import { useCallback, useEffect, useState } from 'react';
import { AddSessionView } from './components/AddSessionView';
import { CalendarDashboardView } from './components/CalendarDashboardView';
import { InstitutionsView } from './components/InstitutionsView';
import { ManageSessionsView } from './components/ManageSessionsView';
import { Navbar } from './components/Navbar';
import {
  AppView,
  CalendarSession,
  CalendarViewMode,
  ConflictCheckResult,
  InstitutionProfile,
} from './types/schedule';
import {
  addExtraDateToSession,
  buildOccurrenceForDate,
  calculateDurationMinutes,
  cancelSingleOccurrence,
  checkOccurrenceDateConflict,
  DeleteInstitutionStrategy,
  deleteInstitutionWithStrategy,
  editInstitutionAndSyncSessions,
  excludeSingleOccurrence,
  findCalendarConflict,
  formatDisplayDate,
  getDayOfWeekFromDate,
  hasOccurrenceOnDate,
  isValidDateString,
  isValidTimeString,
  moveSessionOccurrence,
  restoreSingleOccurrence,
  syncInstitutionProfiles,
  toLocalDateString,
} from './utils/scheduleLogic';
import { loadCalendarState, saveCalendarState } from './utils/storage';

export interface ToggleActiveResult {
  ok: boolean;
  conflict?: ConflictCheckResult;
  nextIsActive?: boolean;
}

export interface ToggleRecurringResult {
  ok: boolean;
  conflict?: ConflictCheckResult;
  nextSessionType?: 'recurring' | 'one-time';
}

export interface OccurrenceActionResult {
  ok: boolean;
  errorTitle?: string;
  errorMessage?: string;
}

export default function App() {
  // Load & auto-migrate existing schedules synchronously; land on My Calendar by default
  const [{ sessions: initialSessions, institutions: initialInstitutions }] = useState(() =>
    loadCalendarState(),
  );

  const [sessions, setSessions] = useState<CalendarSession[]>(initialSessions);
  const [institutions, setInstitutions] = useState<InstitutionProfile[]>(initialInstitutions);
  const [activeView, setActiveView] = useState<AppView>('my-calendar');
  const [calendarViewMode, setCalendarViewMode] = useState<CalendarViewMode>('month');
  const [anchorDate, setAnchorDate] = useState<string>(() => toLocalDateString());
  const [prefillAddDate, setPrefillAddDate] = useState<string | undefined>(undefined);
  const [pendingEditSessionId, setPendingEditSessionId] = useState<string | null>(null);

  useEffect(() => {
    saveCalendarState(sessions, institutions);
  }, [sessions, institutions]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeView]);

  const handleSaveNewSession = useCallback((newSession: CalendarSession) => {
    setSessions((prev) => {
      const next = [...prev, newSession];
      setInstitutions((prevInsts) => syncInstitutionProfiles(next, prevInsts));
      return next;
    });
  }, []);

  const handleUpdateSession = useCallback((updated: CalendarSession) => {
    setSessions((prev) => {
      const next = prev.map((item) => (item.id === updated.id ? updated : item));
      setInstitutions((prevInsts) => syncInstitutionProfiles(next, prevInsts));
      return next;
    });
  }, []);

  const handleDeleteSession = useCallback((id: string) => {
    setSessions((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleAddExtraDate = useCallback(
    (
      sessionId: string,
      extra: {
        date: string;
        startTime: string;
        endTime: string;
        notes?: string;
      },
    ): OccurrenceActionResult => {
      const target = sessions.find((s) => s.id === sessionId);
      if (!target) {
        return { ok: false, errorTitle: 'Jadwal tidak ditemukan', errorMessage: 'Jadwal tidak tersedia.' };
      }
      if (!isValidDateString(extra.date)) {
        return { ok: false, errorTitle: 'Tanggal tidak valid', errorMessage: 'Pilih tanggal tambahan yang valid.' };
      }
      if (!isValidTimeString(extra.startTime) || !isValidTimeString(extra.endTime)) {
        return { ok: false, errorTitle: 'Jam tidak valid', errorMessage: 'Masukkan jam mulai dan selesai yang valid.' };
      }
      if (calculateDurationMinutes(extra.startTime, extra.endTime) < 15) {
        return {
          ok: false,
          errorTitle: 'Durasi terlalu singkat',
          errorMessage: 'Jam selesai harus minimal 15 menit setelah jam mulai.',
        };
      }

      const dup = hasOccurrenceOnDate(target, extra.date);
      if (dup.exists) {
        return {
          ok: false,
          errorTitle: 'Tanggal sudah ada di jadwal',
          errorMessage: dup.isCancelled
            ? `Pertemuan pada ${formatDisplayDate(extra.date)} berstatus Dibatalkan. Klik Pulihkan pada daftar pertemuan.`
            : `Siswa ini sudah memiliki jadwal pada ${formatDisplayDate(extra.date)}. Edit pertemuan tersebut jika ingin mengubah jam.`,
        };
      }

      if (target.isActive && !target.isCancelled) {
        const conflict = checkOccurrenceDateConflict(
          sessionId,
          extra.date,
          extra.startTime,
          extra.endTime,
          sessions,
        );
        if (conflict.hasConflict) {
          return {
            ok: false,
            errorTitle: conflict.title ?? 'Jadwal Bentrok!',
            errorMessage: conflict.message ?? 'Terdapat bentrok jadwal pada tanggal tersebut.',
          };
        }
      }

      setSessions((prev) =>
        prev.map((item) => (item.id === sessionId ? addExtraDateToSession(item, extra) : item)),
      );
      return { ok: true };
    },
    [sessions],
  );

  const handleUpdateOrMoveSingleOccurrence = useCallback(
    (
      sessionId: string,
      fromDate: string,
      targetData: {
        date: string;
        startTime: string;
        endTime: string;
        studentName?: string;
        institutionName?: string;
        price?: number;
        notes?: string;
      },
    ): OccurrenceActionResult => {
      const targetSession = sessions.find((s) => s.id === sessionId);
      if (!targetSession) {
        return { ok: false, errorTitle: 'Jadwal tidak ditemukan', errorMessage: 'Jadwal tidak tersedia.' };
      }
      if (!isValidDateString(targetData.date)) {
        return { ok: false, errorTitle: 'Tanggal tidak valid', errorMessage: 'Pilih tanggal yang valid.' };
      }
      if (!isValidTimeString(targetData.startTime) || !isValidTimeString(targetData.endTime)) {
        return { ok: false, errorTitle: 'Jam tidak valid', errorMessage: 'Masukkan jam mulai dan selesai yang valid.' };
      }
      if (calculateDurationMinutes(targetData.startTime, targetData.endTime) < 15) {
        return {
          ok: false,
          errorTitle: 'Durasi terlalu singkat',
          errorMessage: 'Jam selesai harus minimal 15 menit setelah jam mulai.',
        };
      }

      if (targetData.date !== fromDate) {
        const dup = hasOccurrenceOnDate(targetSession, targetData.date, { ignoreDate: fromDate });
        if (dup.exists) {
          return {
            ok: false,
            errorTitle: 'Tanggal tujuan sudah terisi',
            errorMessage: dup.isCancelled
              ? `Pertemuan pada ${formatDisplayDate(targetData.date)} sudah ada dengan status Dibatalkan.`
              : `Siswa ini sudah memiliki jadwal pada ${formatDisplayDate(targetData.date)}. Pilih tanggal lain.`,
          };
        }
      }

      if (targetSession.isActive && !targetSession.isCancelled) {
        const conflict = checkOccurrenceDateConflict(
          sessionId,
          targetData.date,
          targetData.startTime,
          targetData.endTime,
          sessions,
          { ignoreSelfDate: fromDate },
        );
        if (conflict.hasConflict) {
          return {
            ok: false,
            errorTitle: conflict.title ?? 'Jadwal Bentrok!',
            errorMessage: conflict.message ?? 'Terdapat bentrok jadwal pada tanggal tersebut.',
          };
        }
      }

      setSessions((prev) => {
        const next = prev.map((item) =>
          item.id === sessionId ? moveSessionOccurrence(item, fromDate, targetData) : item,
        );
        setInstitutions((prevInsts) => syncInstitutionProfiles(next, prevInsts));
        return next;
      });
      return { ok: true };
    },
    [sessions],
  );

  const handleCancelSingleOccurrence = useCallback((sessionId: string, date: string) => {
    setSessions((prev) =>
      prev.map((item) => (item.id === sessionId ? cancelSingleOccurrence(item, date) : item)),
    );
  }, []);

  const handleRestoreSingleOccurrence = useCallback(
    (sessionId: string, date: string): OccurrenceActionResult => {
      const target = sessions.find((s) => s.id === sessionId);
      if (!target) {
        return { ok: false, errorTitle: 'Jadwal tidak ditemukan', errorMessage: 'Jadwal tidak tersedia.' };
      }

      const occ = buildOccurrenceForDate(target, date);
      if (!occ) {
        return {
          ok: false,
          errorTitle: 'Pertemuan tidak ditemukan',
          errorMessage: 'Data pertemuan untuk tanggal tersebut tidak ditemukan.',
        };
      }

      if (target.isActive && !target.isCancelled) {
        const conflict = checkOccurrenceDateConflict(
          sessionId,
          date,
          occ.startTime,
          occ.endTime,
          sessions,
          { ignoreSelfDate: date },
        );
        if (conflict.hasConflict) {
          return {
            ok: false,
            errorTitle: conflict.title ?? 'Tidak Dapat Memulihkan',
            errorMessage: conflict.message ?? 'Waktu pada tanggal tersebut bentrok dengan jadwal lain.',
          };
        }
      }

      setSessions((prev) =>
        prev.map((item) => (item.id === sessionId ? restoreSingleOccurrence(item, date) : item)),
      );
      return { ok: true };
    },
    [sessions],
  );

  const handleDeleteSingleOccurrence = useCallback((sessionId: string, date: string) => {
    setSessions((prev) =>
      prev.map((item) => (item.id === sessionId ? excludeSingleOccurrence(item, date) : item)),
    );
  }, []);

  const handleToggleSessionActive = useCallback(
    (id: string): ToggleActiveResult => {
      const target = sessions.find((item) => item.id === id);
      if (!target) return { ok: false };

      const nextIsActive = !target.isActive;
      if (nextIsActive) {
        const candidate: CalendarSession = { ...target, isActive: true, isCancelled: false };
        const conflict = findCalendarConflict(candidate, sessions, {
          excludeSessionId: target.id,
        });
        if (conflict.hasConflict) {
          return { ok: false, conflict };
        }
      }

      setSessions((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isActive: nextIsActive } : item)),
      );
      return { ok: true, nextIsActive };
    },
    [sessions],
  );

  const handleToggleSessionRecurring = useCallback(
    (id: string): ToggleRecurringResult => {
      const target = sessions.find((item) => item.id === id);
      if (!target) return { ok: false };

      const nextSessionType = target.sessionType === 'recurring' ? 'one-time' : 'recurring';
      const nextDays =
        nextSessionType === 'recurring'
          ? target.daysOfWeek.length > 0
            ? target.daysOfWeek
            : [getDayOfWeekFromDate(target.date)]
          : target.daysOfWeek;

      const candidate: CalendarSession = {
        ...target,
        sessionType: nextSessionType,
        daysOfWeek: nextDays,
        intervalWeeks: target.intervalWeeks || 1,
      };

      if (nextSessionType === 'recurring' && candidate.isActive && !candidate.isCancelled) {
        const conflict = findCalendarConflict(candidate, sessions, {
          excludeSessionId: target.id,
        });
        if (conflict.hasConflict) {
          return { ok: false, conflict };
        }
      }

      setSessions((prev) => prev.map((item) => (item.id === id ? candidate : item)));
      return { ok: true, nextSessionType };
    },
    [sessions],
  );

  const handleGoToAddSession = useCallback((prefillDate?: string) => {
    setPrefillAddDate(prefillDate);
    setActiveView('add-session');
  }, []);

  const handleGoToCalendar = useCallback((focusDate?: string) => {
    if (focusDate) {
      setAnchorDate(focusDate);
    }
    setActiveView('my-calendar');
  }, []);

  const handleEditEntireSeries = useCallback((sessionId: string) => {
    setPendingEditSessionId(sessionId);
    setActiveView('manage-sessions');
  }, []);

  const clearPendingEdit = useCallback(() => {
    setPendingEditSessionId(null);
  }, []);

  const handleUpdateInstitution = useCallback((updated: InstitutionProfile) => {
    setInstitutions((prev) => prev.map((p) => (p.key === updated.key ? updated : p)));
  }, []);

  const handleAddInstitution = useCallback((profile: InstitutionProfile) => {
    setInstitutions((prev) => {
      if (prev.some((p) => p.key === profile.key)) return prev;
      return [...prev, profile].sort((a, b) => a.name.localeCompare(b.name));
    });
  }, []);

  const handleEditInstitution = useCallback(
    (originalKey: string, updated: InstitutionProfile): { ok: boolean; error?: string } => {
      const result = editInstitutionAndSyncSessions(originalKey, updated, institutions, sessions);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      setInstitutions(result.institutions);
      setSessions(result.sessions);
      return { ok: true };
    },
    [institutions, sessions],
  );

  const handleDeleteInstitution = useCallback(
    (
      targetKey: string,
      strategy: DeleteInstitutionStrategy,
    ): { ok: boolean; error?: string; affectedCount?: number; targetName?: string } => {
      const result = deleteInstitutionWithStrategy(targetKey, strategy, institutions, sessions);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      setInstitutions(result.institutions);
      setSessions(result.sessions);
      return {
        ok: true,
        affectedCount: result.affectedCount,
        targetName: result.targetName,
      };
    },
    [institutions, sessions],
  );

  return (
    <div className="min-h-screen bg-transparent text-[#233044] print:min-h-0 print:bg-white">
      <Navbar
        activeView={activeView}
        onNavigate={(view) => {
          if (view === 'add-session') setPrefillAddDate(anchorDate);
          setActiveView(view);
        }}
        totalSessions={sessions.length}
        institutionCount={institutions.length}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 print:max-w-none print:p-0">
        {activeView === 'my-calendar' && (
          <CalendarDashboardView
            sessions={sessions}
            institutions={institutions}
            viewMode={calendarViewMode}
            onChangeViewMode={setCalendarViewMode}
            anchorDate={anchorDate}
            onChangeAnchorDate={setAnchorDate}
            onGoToAddSession={handleGoToAddSession}
            onGoToManageSessions={() => setActiveView('manage-sessions')}
            onEditEntireSeries={handleEditEntireSeries}
            onUpdateOrMoveSingleOccurrence={handleUpdateOrMoveSingleOccurrence}
            onCancelSingleOccurrence={handleCancelSingleOccurrence}
            onDeleteSingleOccurrence={handleDeleteSingleOccurrence}
            onDeleteEntireSeries={handleDeleteSession}
          />
        )}

        {activeView === 'add-session' && (
          <AddSessionView
            sessions={sessions}
            institutions={institutions}
            initialDate={prefillAddDate}
            onSaveSession={handleSaveNewSession}
            onGoToCalendar={handleGoToCalendar}
          />
        )}

        {activeView === 'manage-sessions' && (
          <ManageSessionsView
            sessions={sessions}
            institutions={institutions}
            initialEditSessionId={pendingEditSessionId}
            onClearInitialEdit={clearPendingEdit}
            onUpdateSession={handleUpdateSession}
            onDeleteSession={handleDeleteSession}
            onToggleActive={handleToggleSessionActive}
            onToggleRecurring={handleToggleSessionRecurring}
            onAddExtraDate={handleAddExtraDate}
            onUpdateOrMoveSingleOccurrence={handleUpdateOrMoveSingleOccurrence}
            onCancelSingleOccurrence={handleCancelSingleOccurrence}
            onRestoreSingleOccurrence={handleRestoreSingleOccurrence}
            onDeleteSingleOccurrence={handleDeleteSingleOccurrence}
            onGoToAdd={() => handleGoToAddSession(anchorDate)}
          />
        )}

        {activeView === 'institutions' && (
          <InstitutionsView
            institutions={institutions}
            sessions={sessions}
            onUpdateInstitution={handleUpdateInstitution}
            onAddInstitution={handleAddInstitution}
            onEditInstitution={handleEditInstitution}
            onDeleteInstitution={handleDeleteInstitution}
          />
        )}
      </main>
    </div>
  );
}

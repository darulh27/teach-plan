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
  applySingleOccurrenceOverride,
  excludeSingleOccurrence,
  findCalendarConflict,
  syncInstitutionProfiles,
  toLocalDateString,
} from './utils/scheduleLogic';
import { loadCalendarState, saveCalendarState } from './utils/storage';

export interface ToggleActiveResult {
  ok: boolean;
  conflict?: ConflictCheckResult;
  nextIsActive?: boolean;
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

  const handleUpdateSingleOccurrence = useCallback(
    (
      sessionId: string,
      date: string,
      patch: {
        startTime: string;
        endTime: string;
        durationMinutes: number;
        studentName: string;
        institutionName: string;
        price?: number;
        notes?: string;
      },
    ) => {
      setSessions((prev) =>
        prev.map((item) =>
          item.id === sessionId
            ? applySingleOccurrenceOverride(item, date, { ...patch, cancelled: false })
            : item,
        ),
      );
    },
    [],
  );

  const handleCancelSingleOccurrence = useCallback((sessionId: string, date: string) => {
    setSessions((prev) =>
      prev.map((item) =>
        item.id === sessionId
          ? applySingleOccurrenceOverride(item, date, { cancelled: true })
          : item,
      ),
    );
  }, []);

  const handleDeleteSingleOccurrence = useCallback((sessionId: string, date: string) => {
    setSessions((prev) =>
      prev.map((item) =>
        item.id === sessionId ? excludeSingleOccurrence(item, date) : item,
      ),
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

  return (
    <div className="min-h-screen bg-white text-[#45363A] print:min-h-0 print:bg-white">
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
            onUpdateSingleOccurrence={handleUpdateSingleOccurrence}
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
            onCancelSingleOccurrence={handleCancelSingleOccurrence}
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
          />
        )}
      </main>
    </div>
  );
}

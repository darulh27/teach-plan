import { useCallback, useEffect, useState } from 'react';
import { AddScheduleView } from './components/AddScheduleView';
import { DashboardView } from './components/DashboardView';
import { ManageScheduleView } from './components/ManageScheduleView';
import { Navbar } from './components/Navbar';
import { AppView, ConflictCheckResult, TeachingSession } from './types/schedule';
import { findScheduleConflict } from './utils/scheduleLogic';
import { loadSavedSessions, saveSessions } from './utils/storage';

export interface ToggleActiveResult {
  ok: boolean;
  conflict?: ConflictCheckResult;
  nextIsActive?: boolean;
}

export default function App() {
  // Always load saved schedules synchronously so opening the app immediately lands on My Schedule
  const [savedSessions, setSavedSessions] = useState<TeachingSession[]>(() => loadSavedSessions());
  const [draftSessions, setDraftSessions] = useState<TeachingSession[]>([]);
  const [activeView, setActiveView] = useState<AppView>('my-schedule');
  const [pendingEditSessionId, setPendingEditSessionId] = useState<string | null>(null);

  useEffect(() => {
    saveSessions(savedSessions);
  }, [savedSessions]);

  const handleAddDraft = useCallback((session: TeachingSession) => {
    setDraftSessions((prev) => [...prev, session]);
  }, []);

  const handleRemoveDraft = useCallback((id: string) => {
    setDraftSessions((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleConvertSchedule = useCallback(() => {
    if (draftSessions.length === 0) return;
    setSavedSessions((prev) => [...prev, ...draftSessions]);
    setDraftSessions([]);
    setActiveView('my-schedule');
  }, [draftSessions]);

  const handleUpdateSession = useCallback((updated: TeachingSession) => {
    setSavedSessions((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  }, []);

  const handleDeleteSession = useCallback((id: string) => {
    setSavedSessions((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleToggleSessionActive = useCallback(
    (id: string): ToggleActiveResult => {
      const target = savedSessions.find((item) => item.id === id);
      if (!target) return { ok: false };

      const nextIsActive = !target.isActive;
      if (nextIsActive) {
        const conflict = findScheduleConflict(
          {
            day: target.day,
            startTime: target.startTime,
            endTime: target.endTime,
          },
          savedSessions,
          target.id,
        );
        if (conflict.hasConflict) {
          return { ok: false, conflict };
        }
      }

      setSavedSessions((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isActive: nextIsActive } : item)),
      );
      return { ok: true, nextIsActive };
    },
    [savedSessions],
  );

  const handleGoToManage = useCallback((sessionId?: string) => {
    if (sessionId) {
      setPendingEditSessionId(sessionId);
    }
    setActiveView('manage-schedule');
  }, []);

  const clearPendingEdit = useCallback(() => {
    setPendingEditSessionId(null);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        activeView={activeView}
        onNavigate={setActiveView}
        totalSessions={savedSessions.length}
        draftCount={draftSessions.length}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {activeView === 'my-schedule' && (
          <DashboardView
            sessions={savedSessions}
            onGoToAdd={() => setActiveView('add-schedule')}
            onGoToManage={handleGoToManage}
            onDeactivateSession={(id) => handleToggleSessionActive(id)}
          />
        )}

        {activeView === 'add-schedule' && (
          <AddScheduleView
            savedSessions={savedSessions}
            draftSessions={draftSessions}
            onAddDraft={handleAddDraft}
            onRemoveDraft={handleRemoveDraft}
            onConvertSchedule={handleConvertSchedule}
          />
        )}

        {activeView === 'manage-schedule' && (
          <ManageScheduleView
            sessions={savedSessions}
            initialEditSessionId={pendingEditSessionId}
            onClearInitialEdit={clearPendingEdit}
            onUpdateSession={handleUpdateSession}
            onDeleteSession={handleDeleteSession}
            onToggleActive={handleToggleSessionActive}
            onGoToAdd={() => setActiveView('add-schedule')}
          />
        )}
      </main>
    </div>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api/client';
import GenerateTimetableModal from './components/GenerateTimetableModal';
import Layout from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import ConflictsPage from './pages/ConflictsPage';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import ManagementPage from './pages/ManagementPage';
import TimetablePage from './pages/TimetablePage';
import { exportTimetableToPDF } from './utils/exportTimetable';

function AuthenticatedApp() {
  const { user, loading: authLoading } = useAuth();
  const { addToast } = useToast();

  const [activePage, setActivePage] = useState('dashboard');
  const [overview, setOverview] = useState(null);
  const [timetables, setTimetables] = useState([]);
  const [selectedTimetableId, setSelectedTimetableId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generateOpen, setGenerateOpen] = useState(false);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [ov, tts] = await Promise.all([api.getDashboardOverview(), api.getTimetables()]);
      setOverview(ov);
      setTimetables(tts);
      setSelectedTimetableId((prev) => {
        if (prev && tts.some((t) => t._id === prev)) return prev;
        return ov.activeTimetable?._id || tts[0]?._id || null;
      });
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user, addToast]);

  useEffect(() => {
    if (user) {
      refreshAll();
    }
  }, [user, refreshAll]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-semibold text-slate-500">
        Initializing CampusFlow...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const isManagementPage = ['faculty', 'subjects', 'classrooms', 'groups'].includes(activePage);

  function handleQuickExport() {
    const active = timetables.find((t) => t._id === selectedTimetableId) || timetables[0];
    if (!active) {
      addToast('Generate a timetable first before exporting.', 'warning');
      return;
    }
    exportTimetableToPDF(active, active.sessions || [], 'All');
    addToast(`Exported "${active.name}" to PDF.`, 'success');
  }

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      onQuickGenerate={() => setGenerateOpen(true)}
      academicYear={overview?.kpis?.academicYear}
      conflictCount={overview?.kpis?.detectedConflicts || 0}
    >
      {activePage === 'dashboard' && (
        <DashboardPage
          overview={overview}
          loading={loading}
          onRefresh={refreshAll}
          onNavigate={setActivePage}
          onOpenGenerate={() => setGenerateOpen(true)}
          onQuickExport={handleQuickExport}
        />
      )}

      {activePage === 'timetable' && (
        <TimetablePage
          timetables={timetables}
          selectedTimetableId={selectedTimetableId}
          onSelectTimetableId={setSelectedTimetableId}
          onRefreshAll={refreshAll}
          onOpenGenerate={() => setGenerateOpen(true)}
          onNavigateConflicts={() => setActivePage('conflicts')}
        />
      )}

      {activePage === 'conflicts' && (
        <ConflictsPage
          timetables={timetables}
          selectedTimetableId={selectedTimetableId}
          onSelectTimetableId={setSelectedTimetableId}
          onRefreshAll={refreshAll}
          onNavigateTimetable={() => setActivePage('timetable')}
        />
      )}

      {isManagementPage && (
        <ManagementPage
          section={activePage}
          onSectionChange={setActivePage}
          onDataChanged={refreshAll}
        />
      )}

      <GenerateTimetableModal
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        onGenerated={(newId) => {
          setSelectedTimetableId(newId);
          setActivePage('timetable');
          refreshAll();
        }}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AuthenticatedApp />
      </AuthProvider>
    </ToastProvider>
  );
}

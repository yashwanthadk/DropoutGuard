import { AppShell } from './components/layout/AppShell';
import { StudentDetailDrawer } from './components/students/StudentDetailDrawer';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppProvider, useAppData } from './hooks/useAppData';
import { AttendanceEntryPage } from './pages/AttendanceEntryPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { SavedAttendancePage } from './pages/SavedAttendancePage';
import { SettingsPage } from './pages/SettingsPage';
import { StudentsPage } from './pages/StudentsPage';
import { TrendsPage } from './pages/TrendsPage';

function MainRouter() {
  const { currentTeacher, activeRoute } = useAppData();

  if (!currentTeacher) {
    return <AuthPage />;
  }

  return (
    <>
      <AppShell>
        {activeRoute === 'dashboard' && <DashboardPage />}
        {activeRoute === 'attendance' && <AttendanceEntryPage />}
        {activeRoute === 'history' && <HistoryPage />}
        {activeRoute === 'saved-attendance' && <SavedAttendancePage />}
        {activeRoute === 'students' && <StudentsPage />}
        {activeRoute === 'trends' && <TrendsPage />}
        {activeRoute === 'settings' && <SettingsPage />}
      </AppShell>
      <StudentDetailDrawer />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
      <ToastContainer />
    </AppProvider>
  );
}

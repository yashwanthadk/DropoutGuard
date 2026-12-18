import React, { useState } from 'react';
import {
  CalendarCheck,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  AIET_LOGO_ALT,
  AIET_LOGO_SRC,
  INSTITUTION_NAME,
  PORTAL_NAME,
} from '../../constants/branding';
import { useAppData } from '../../hooks/useAppData';
import { PageRoute } from '../../types';

interface NavItem {
  id: PageRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'attendance', label: 'Daily Attendance', shortLabel: 'Attend', icon: CalendarCheck },
  { id: 'history', label: 'History', shortLabel: 'History', icon: History },
  { id: 'trends', label: 'Attendance Trends', shortLabel: 'Trends', icon: TrendingUp },
  { id: 'students', label: 'Students', shortLabel: 'Students', icon: Users },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const ROUTE_TITLES: Record<PageRoute, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Overview',
    subtitle: 'Attendance health, risk alerts, and open follow-ups across your classes.',
  },
  attendance: {
    title: 'Daily Attendance',
    subtitle: 'Record or update attendance by class and date.',
  },
  history: {
    title: 'Attendance History',
    subtitle: 'Chronological log of saved class attendance grouped by month.',
  },
  'saved-attendance': {
    title: 'Saved Attendance',
    subtitle: 'Read-only daily attendance sheet with summary metrics and CSV export.',
  },
  students: {
    title: 'Student Roster',
    subtitle: 'Manage student profiles, guardian contacts, and follow-up records.',
  },
  trends: {
    title: 'Attendance Trends',
    subtitle: 'Review individual attendance rates, absence streaks, and 6-week patterns.',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Account details, display preferences, and demo workspace controls.',
  },
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    currentTeacher,
    activeRoute,
    setActiveRoute,
    theme,
    toggleTheme,
    logout,
    getStudentsWithMetrics,
  } = useAppData();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const atRiskCount = React.useMemo(() => {
    return getStudentsWithMetrics('30d').filter((s) => s.metrics.isAtRisk).length;
  }, [getStudentsWithMetrics]);

  const currentMeta = ROUTE_TITLES[activeRoute];

  const handleNavigate = (route: PageRoute) => {
    setActiveRoute(route);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="flex min-h-16 items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700">
            <img
              src={AIET_LOGO_SRC}
              alt={AIET_LOGO_ALT}
              decoding="async"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="font-display text-xs font-bold leading-snug text-slate-900 dark:text-slate-100">
              {INSTITUTION_NAME}
            </p>
            <p className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
              {PORTAL_NAME}
            </p>
          </div>
        </div>

        <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeRoute === item.id ||
              (item.id === 'history' && activeRoute === 'saved-attendance');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Icon
                    className={`h-4.5 w-4.5 shrink-0 ${
                      isActive
                        ? 'text-teal-700 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'trends' && atRiskCount > 0 && (
                  <span className="font-mono text-xs font-medium text-rose-600 dark:text-rose-400 tabular-nums">
                    {atRiskCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {currentTeacher?.name}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {currentTeacher?.email}
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Log out"
              aria-label="Log out"
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 shrink-0"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex w-72 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex min-h-14 items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700">
                  <img
                    src={AIET_LOGO_SRC}
                    alt={AIET_LOGO_ALT}
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold leading-tight text-slate-900 dark:text-slate-100">
                    {INSTITUTION_NAME}
                  </p>
                  <p className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                    {PORTAL_NAME}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeRoute === item.id ||
                  (item.id === 'history' && activeRoute === 'saved-attendance');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'trends' && atRiskCount > 0 && (
                      <span className="font-mono text-xs font-medium text-rose-600 dark:text-rose-400 tabular-nums">
                        {atRiskCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4 dark:border-slate-800">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {currentTeacher?.name}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {currentTeacher?.email}
              </p>
              <button
                type="button"
                onClick={logout}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Log out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:h-16 lg:px-8 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-600 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* Mobile Institutional Brand */}
            <div className="flex min-w-0 items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700">
                <img
                  src={AIET_LOGO_SRC}
                  alt={AIET_LOGO_ALT}
                  decoding="async"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="line-clamp-2 font-display text-xs font-semibold leading-tight text-slate-900 dark:text-slate-100">
                {INSTITUTION_NAME}
              </span>
            </div>

            {/* Desktop Route Heading */}
            <div className="hidden min-w-0 lg:block">
              <h1 className="truncate font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {currentMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {activeRoute !== 'attendance' && (
              <button
                type="button"
                onClick={() => handleNavigate('attendance')}
                className="hidden rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:inline-flex sm:items-center sm:gap-1.5 whitespace-nowrap shrink-0 dark:bg-teal-600 dark:hover:bg-teal-700"
              >
                <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mark Attendance</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Viewport */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <h1 className="mb-1 font-display text-lg font-semibold text-slate-900 lg:hidden dark:text-slate-100">
            {currentMeta.title}
          </h1>
          <p className="mb-5 text-sm text-slate-600 dark:text-slate-400">
            {currentMeta.subtitle}
          </p>
          {children}
        </main>

        {/* Institutional Footer */}
        <footer className="mt-auto border-t border-slate-200 bg-white/70 px-4 py-4 pb-20 text-center text-xs text-slate-500 sm:px-6 lg:px-8 lg:pb-4 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          {INSTITUTION_NAME} · {PORTAL_NAME}
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-slate-200 bg-white px-1 lg:hidden dark:border-slate-800 dark:bg-slate-900"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeRoute === item.id ||
            (item.id === 'history' && activeRoute === 'saved-attendance');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

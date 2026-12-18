import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { attendanceService, AttendanceEntryInput } from '../services/attendanceService';
import { authService, AuthResult } from '../services/authService';
import { followUpService, CreateFollowUpInput } from '../services/followUpService';
import { resetAllDemoData, STORAGE_KEYS, writeJSON } from '../services/storage';
import {
  CreateStudentInput,
  studentService,
  UpdateStudentInput,
} from '../services/studentService';
import { supabaseSyncService } from '../services/supabaseSyncService';
import {
  AttendanceRecord,
  ClassSection,
  DateRangePreset,
  FollowUp,
  FollowUpStatus,
  PageRoute,
  SavedAttendanceTarget,
  Student,
  StudentWithMetrics,
  Teacher,
  ToastMessage,
} from '../types';
import { getDateRangeCutoff, getTodayISO } from '../utils/date';
import { buildWeeklyBuckets, evaluateStudentRisk } from '../utils/risk';

export type DrawerTab = 'overview' | 'followups';

interface AppContextValue {
  currentTeacher: Teacher | null;
  isLoading: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeRoute: PageRoute;
  setActiveRoute: (route: PageRoute) => void;
  savedViewTarget: SavedAttendanceTarget | null;
  savedViewOrigin: 'history' | 'attendance';
  openSavedAttendanceView: (
    classId: string,
    date: string,
    origin?: 'history' | 'attendance'
  ) => void;
  attendanceEntryTarget: SavedAttendanceTarget | null;
  openAttendanceEntryForDay: (classId: string, date: string) => void;
  clearAttendanceEntryTarget: () => void;
  classes: ClassSection[];
  students: Student[];
  attendance: AttendanceRecord[];
  followUps: FollowUp[];
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  selectedStudentId: string | null;
  drawerInitialTab: DrawerTab;
  openStudentDrawer: (studentId: string, tab?: DrawerTab) => void;
  closeStudentDrawer: () => void;
  login: (email: string, password: string) => AuthResult;
  signup: (name: string, email: string, password: string) => AuthResult;
  logout: () => void;
  createStudent: (input: CreateStudentInput) => { success: boolean; error?: string };
  updateStudent: (input: UpdateStudentInput) => { success: boolean; error?: string };
  deleteStudent: (studentId: string) => void;
  saveAttendanceBatch: (date: string, entries: AttendanceEntryInput[]) => Promise<void>;
  syncAttendanceRecords: (nextRecords: AttendanceRecord[]) => void;
  createFollowUp: (input: CreateFollowUpInput) => void;
  updateFollowUpStatus: (followUpId: string, status: FollowUpStatus) => void;
  resetDemoData: () => void;
  syncWorkspaceToSupabase: () => Promise<void>;
  getStudentsWithMetrics: (range?: DateRangePreset) => StudentWithMetrics[];
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [currentTeacher, setCurrentTeacher] = useState<Teacher | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeRoute, setActiveRouteState] = useState<PageRoute>('dashboard');

  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [drawerInitialTab, setDrawerInitialTab] = useState<DrawerTab>('overview');
  const [savedViewTarget, setSavedViewTarget] = useState<SavedAttendanceTarget | null>(null);
  const [savedViewOrigin, setSavedViewOrigin] = useState<'history' | 'attendance'>('history');
  const [attendanceEntryTarget, setAttendanceEntryTarget] = useState<SavedAttendanceTarget | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }, [theme]);

  const loadAllFromStorage = useCallback(() => {
    const teacher = authService.getCurrentTeacher();
    setCurrentTeacher(teacher);
    setClasses(studentService.getClasses());
    setStudents(studentService.getAllStudents());
    setAttendance(attendanceService.getAllRecords());
    setFollowUps(followUpService.getAllFollowUps());
  }, []);

  const hydrateFromSupabase = useCallback(async () => {
    const result = await supabaseSyncService.hydrateWorkspace();
    if (result.status === 'ok') {
      const { classes: sbClasses, students: sbStudents, attendance: sbAtt, followUps: sbFu } =
        result.data;
      writeJSON<ClassSection[]>(STORAGE_KEYS.CLASSES, sbClasses);
      writeJSON<Student[]>(STORAGE_KEYS.STUDENTS, sbStudents);
      writeJSON<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, sbAtt);
      writeJSON<FollowUp[]>(STORAGE_KEYS.FOLLOWUPS, sbFu);
      setClasses(sbClasses);
      setStudents(sbStudents);
      setAttendance(sbAtt);
      setFollowUps(sbFu);
      return;
    }

    if (result.status === 'empty') {
      await supabaseSyncService.pushFullWorkspace({
        classes: studentService.getClasses(),
        students: studentService.getAllStudents(),
        attendance: attendanceService.getAllRecords(),
        followUps: followUpService.getAllFollowUps(),
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadAllFromStorage();
    hydrateFromSupabase()
      .catch(() => {
        // Ignore network errors on boot; local data remains available
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [hydrateFromSupabase, loadAllFromStorage]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const duration = toast.durationMs ?? 4000;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, duration);
    },
    [dismissToast]
  );

  const setActiveRoute = useCallback((route: PageRoute) => {
    setActiveRouteState(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openSavedAttendanceView = useCallback(
    (classId: string, date: string, origin: 'history' | 'attendance' = 'history') => {
      setSavedViewTarget({ classId, date });
      setSavedViewOrigin(origin);
      setActiveRouteState('saved-attendance');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const openAttendanceEntryForDay = useCallback((classId: string, date: string) => {
    setAttendanceEntryTarget({ classId, date });
    setActiveRouteState('attendance');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearAttendanceEntryTarget = useCallback(() => {
    setAttendanceEntryTarget(null);
  }, []);

  const openStudentDrawer = useCallback((studentId: string, tab: DrawerTab = 'overview') => {
    setDrawerInitialTab(tab);
    setSelectedStudentId(studentId);
  }, []);

  const closeStudentDrawer = useCallback(() => {
    setSelectedStudentId(null);
  }, []);

  const login = useCallback(
    (email: string, password: string): AuthResult => {
      const res = authService.login(email, password);
      if (res.success && res.teacher) {
        loadAllFromStorage();
        void hydrateFromSupabase();
        setActiveRouteState('dashboard');
        addToast({
          type: 'success',
          title: `Welcome back, ${res.teacher.name}`,
        });
      }
      return res;
    },
    [addToast, hydrateFromSupabase, loadAllFromStorage]
  );

  const signup = useCallback(
    (name: string, email: string, password: string): AuthResult => {
      const res = authService.signup(name, email, password);
      if (res.success && res.teacher) {
        loadAllFromStorage();
        void hydrateFromSupabase();
        setActiveRouteState('dashboard');
        addToast({
          type: 'success',
          title: 'Account created',
          description: `Signed in as ${res.teacher.name}`,
        });
      }
      return res;
    },
    [addToast, hydrateFromSupabase, loadAllFromStorage]
  );

  const logout = useCallback(() => {
    authService.logout();
    setCurrentTeacher(null);
    setSelectedStudentId(null);
    addToast({
      type: 'info',
      title: 'Signed out',
      description: 'Your session has been closed.',
    });
  }, [addToast]);

  const createStudent = useCallback(
    (input: CreateStudentInput) => {
      const res = studentService.createStudent(input);
      if (res.success && res.student) {
        const nextClasses = studentService.getClasses();
        setStudents(studentService.getAllStudents());
        void supabaseSyncService.upsertStudent(res.student, nextClasses).then((syncRes) => {
          if (!syncRes.success && syncRes.errorCode !== 'not_configured') {
            addToast({
              type: 'error',
              title: 'Saved locally — Supabase sync failed',
              description: syncRes.errorMessage,
            });
          }
        });
        addToast({
          type: 'success',
          title: 'Student added',
          description: `${res.student.name} (${res.student.rollNumber}) added to roster.`,
        });
      }
      return { success: res.success, error: res.error };
    },
    [addToast]
  );

  const updateStudent = useCallback(
    (input: UpdateStudentInput) => {
      const res = studentService.updateStudent(input);
      if (res.success && res.student) {
        const nextClasses = studentService.getClasses();
        setStudents(studentService.getAllStudents());
        void supabaseSyncService.upsertStudent(res.student, nextClasses).then((syncRes) => {
          if (!syncRes.success && syncRes.errorCode !== 'not_configured') {
            addToast({
              type: 'error',
              title: 'Saved locally — Supabase sync failed',
              description: syncRes.errorMessage,
            });
          }
        });
        addToast({
          type: 'success',
          title: 'Student updated',
          description: `Saved changes for ${res.student.name}.`,
        });
      }
      return { success: res.success, error: res.error };
    },
    [addToast]
  );

  const deleteStudent = useCallback(
    (studentId: string) => {
      const target = students.find((s) => s.id === studentId);
      studentService.deleteStudent(studentId);
      setStudents(studentService.getAllStudents());
      setAttendance(attendanceService.getAllRecords());
      setFollowUps(followUpService.getAllFollowUps());
      if (selectedStudentId === studentId) {
        setSelectedStudentId(null);
      }
      void supabaseSyncService.deleteStudent(studentId).then((syncRes) => {
        if (!syncRes.success && syncRes.errorCode !== 'not_configured') {
          addToast({
            type: 'error',
            title: 'Deleted locally — Supabase sync failed',
            description: syncRes.errorMessage,
          });
        }
      });
      addToast({
        type: 'info',
        title: 'Student removed',
        description: target ? `${target.name} and their records were deleted.` : undefined,
      });
    },
    [addToast, selectedStudentId, students]
  );

  const saveAttendanceBatch = useCallback(
    async (date: string, entries: AttendanceEntryInput[]) => {
      try {
        const updated = attendanceService.saveBatchForDate(
          date,
          entries,
          currentTeacher?.id
        );
        setAttendance(updated);

        const targetStudentIds = new Set(entries.map((e) => e.studentId));
        const batchRecords = updated.filter(
          (r) => r.date === date && targetStudentIds.has(r.studentId)
        );

        const syncRes = await supabaseSyncService.upsertAttendanceBatch(
          batchRecords,
          studentService.getClasses(),
          studentService.getAllStudents()
        );

        if (syncRes.success) {
          addToast({
            type: 'success',
            title: 'Attendance saved',
            description: `Saved ${entries.length} records for ${date} to Supabase.`,
          });
        } else if (syncRes.errorCode === 'not_configured') {
          addToast({
            type: 'success',
            title: 'Attendance saved',
            description: `Updated records for ${entries.length} students on ${date}.`,
          });
        } else {
          addToast({
            type: 'error',
            title: 'Saved locally — Supabase sync failed',
            description: syncRes.errorMessage,
            durationMs: 6500,
          });
        }
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Could not save attendance',
          description:
            err instanceof Error ? err.message : 'Failed to save attendance records.',
        });
      }
    },
    [addToast, currentTeacher?.id]
  );

  const syncAttendanceRecords = useCallback((nextRecords: AttendanceRecord[]) => {
    setAttendance(nextRecords);
  }, []);

  const createFollowUp = useCallback(
    (input: CreateFollowUpInput) => {
      const created = followUpService.createFollowUp(input);
      setFollowUps(followUpService.getAllFollowUps());
      void supabaseSyncService
        .upsertFollowUp(created, studentService.getClasses(), studentService.getAllStudents())
        .then((syncRes) => {
          if (!syncRes.success && syncRes.errorCode !== 'not_configured') {
            addToast({
              type: 'error',
              title: 'Saved locally — Supabase sync failed',
              description: syncRes.errorMessage,
            });
          }
        });
      addToast({
        type: 'success',
        title: 'Follow-up logged',
        description: `${input.actionType} recorded as ${input.status}.`,
      });
    },
    [addToast]
  );

  const updateFollowUpStatus = useCallback(
    (followUpId: string, status: FollowUpStatus) => {
      const next = followUpService.updateStatus(followUpId, status);
      setFollowUps(next);
      void supabaseSyncService.updateFollowUpStatus(followUpId, status).then((syncRes) => {
        if (!syncRes.success && syncRes.errorCode !== 'not_configured') {
          addToast({
            type: 'error',
            title: 'Updated locally — Supabase sync failed',
            description: syncRes.errorMessage,
          });
        }
      });
      addToast({
        type: 'success',
        title: status === 'Resolved' ? 'Follow-up resolved' : 'Follow-up reopened',
      });
    },
    [addToast]
  );

  const syncWorkspaceToSupabase = useCallback(async () => {
    const syncRes = await supabaseSyncService.pushFullWorkspace({
      classes: studentService.getClasses(),
      students: studentService.getAllStudents(),
      attendance: attendanceService.getAllRecords(),
      followUps: followUpService.getAllFollowUps(),
    });

    if (syncRes.success) {
      addToast({
        type: 'success',
        title: 'Workspace synced to Supabase',
        description: 'All classes, students, attendance records, and follow-ups are up to date.',
      });
    } else {
      addToast({
        type: 'error',
        title: 'Supabase sync failed',
        description: syncRes.errorMessage,
        durationMs: 6500,
      });
    }
  }, [addToast]);

  const resetDemoData = useCallback(() => {
    setIsLoading(true);
    resetAllDemoData();
    loadAllFromStorage();
    setSelectedStudentId(null);

    const snapshot = {
      classes: studentService.getClasses(),
      students: studentService.getAllStudents(),
      attendance: attendanceService.getAllRecords(),
      followUps: followUpService.getAllFollowUps(),
    };

    supabaseSyncService
      .replaceFullWorkspace(snapshot)
      .then((syncRes) => {
        if (!syncRes.success && syncRes.errorCode !== 'not_configured') {
          addToast({
            type: 'error',
            title: 'Demo reset locally — Supabase sync failed',
            description: syncRes.errorMessage,
            durationMs: 6500,
          });
        } else {
          addToast({
            type: 'success',
            title: 'Demo data restored',
            description:
              '3 classes, 90 students, and 30 school days of attendance were reset.',
          });
        }
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [addToast, loadAllFromStorage]);

  const classMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cls of classes) {
      map.set(cls.id, cls.name);
    }
    return map;
  }, [classes]);

  const getStudentsWithMetrics = useCallback(
    (range: DateRangePreset = 'all'): StudentWithMetrics[] => {
      // Find latest attendance date as reference for presets so seeded dates stay aligned even on weekends
      const latestDate = attendance.reduce(
        (max, r) => (r.date > max ? r.date : max),
        ''
      );
      const cutoff = latestDate ? getDateRangeCutoff(range, latestDate) : null;

      const recordsByStudent = new Map<string, AttendanceRecord[]>();
      const allRecordsByStudent = new Map<string, AttendanceRecord[]>();

      for (const rec of attendance) {
        const allList = allRecordsByStudent.get(rec.studentId) || [];
        allList.push(rec);
        allRecordsByStudent.set(rec.studentId, allList);

        if (!cutoff || rec.date >= cutoff) {
          const list = recordsByStudent.get(rec.studentId) || [];
          list.push(rec);
          recordsByStudent.set(rec.studentId, list);
        }
      }

      const followUpsByStudent = new Map<string, FollowUp[]>();
      for (const fu of followUps) {
        const list = followUpsByStudent.get(fu.studentId) || [];
        list.push(fu);
        followUpsByStudent.set(fu.studentId, list);
      }

      return students.map((student) => {
        const filteredRecords = recordsByStudent.get(student.id) || [];
        const fullRecords = allRecordsByStudent.get(student.id) || [];
        const metrics = evaluateStudentRisk(filteredRecords);
        const weeklyPattern = buildWeeklyBuckets(fullRecords, 6);
        const studentFollowUps = followUpsByStudent.get(student.id) || [];
        const openFollowUpsCount = studentFollowUps.filter((f) => f.status === 'Open').length;

        return {
          ...student,
          className: classMap.get(student.classId) || 'Unassigned',
          metrics,
          weeklyPattern,
          openFollowUpsCount,
          totalFollowUpsCount: studentFollowUps.length,
          lastFollowUpDate: studentFollowUps[0]?.date ?? null,
        };
      });
    },
    [attendance, classMap, followUps, students]
  );

  const resolvedSavedViewTarget = useMemo(() => {
    if (savedViewTarget) return savedViewTarget;
    if (classes.length === 0) return null;
    return { classId: classes[0].id, date: getTodayISO() };
  }, [classes, savedViewTarget]);

  const value = useMemo<AppContextValue>(
    () => ({
      currentTeacher,
      isLoading,
      theme,
      toggleTheme,
      activeRoute,
      setActiveRoute,
      savedViewTarget: resolvedSavedViewTarget,
      savedViewOrigin,
      openSavedAttendanceView,
      attendanceEntryTarget,
      openAttendanceEntryForDay,
      clearAttendanceEntryTarget,
      classes,
      students,
      attendance,
      followUps,
      toasts,
      addToast,
      dismissToast,
      selectedStudentId,
      drawerInitialTab,
      openStudentDrawer,
      closeStudentDrawer,
      login,
      signup,
      logout,
      createStudent,
      updateStudent,
      deleteStudent,
      saveAttendanceBatch,
      syncAttendanceRecords,
      createFollowUp,
      updateFollowUpStatus,
      resetDemoData,
      syncWorkspaceToSupabase,
      getStudentsWithMetrics,
    }),
    [
      currentTeacher,
      isLoading,
      theme,
      toggleTheme,
      activeRoute,
      setActiveRoute,
      resolvedSavedViewTarget,
      savedViewOrigin,
      openSavedAttendanceView,
      attendanceEntryTarget,
      openAttendanceEntryForDay,
      clearAttendanceEntryTarget,
      classes,
      students,
      attendance,
      followUps,
      toasts,
      addToast,
      dismissToast,
      selectedStudentId,
      drawerInitialTab,
      openStudentDrawer,
      closeStudentDrawer,
      login,
      signup,
      logout,
      createStudent,
      updateStudent,
      deleteStudent,
      saveAttendanceBatch,
      syncAttendanceRecords,
      createFollowUp,
      updateFollowUpStatus,
      resetDemoData,
      syncWorkspaceToSupabase,
      getStudentsWithMetrics,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppData(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside AppProvider');
  }
  return ctx;
}

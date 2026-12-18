import { generateSeedData } from '../data/seedData';
import {
  AttendanceRecord,
  ClassSection,
  FollowUp,
  Student,
  Teacher,
} from '../types';

export const STORAGE_KEYS = {
  INITIALIZED: 'dg_initialized_v1',
  TEACHERS: 'dg_teachers_v1',
  SESSION_TEACHER_ID: 'dg_session_teacher_id_v1',
  CLASSES: 'dg_classes_v1',
  STUDENTS: 'dg_students_v1',
  ATTENDANCE: 'dg_attendance_v1',
  FOLLOWUPS: 'dg_followups_v1',
  THEME: 'dg_theme_v1',
} as const;

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error('Failed to write to localStorage:', err);
    return false;
  }
}

export function writeJSONStrict<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Failed to write to localStorage:', err);
    throw new Error(
      'Unable to save changes to browser storage. Please free up storage space and try again.'
    );
  }
}

export function ensureSeeded(): void {
  const isInitialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
  if (isInitialized === 'true') {
    const classes = readJSON<ClassSection[]>(STORAGE_KEYS.CLASSES, []);
    const students = readJSON<Student[]>(STORAGE_KEYS.STUDENTS, []);
    if (classes.length > 0 && students.length > 0) {
      const attendance = readJSON<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, []);
      if (attendance.some((r) => !r.savedAt)) {
        const teachers = readJSON<Teacher[]>(STORAGE_KEYS.TEACHERS, []);
        const fallbackTeacherId = teachers[0]?.id ?? 'teacher-1';
        const studentClassMap = new Map(students.map((s) => [s.id, s.classId]));
        const classIndexMap = new Map(classes.map((c, idx) => [c.id, idx]));

        const migrated = attendance.map((r) => {
          if (r.savedAt) return r;
          const [yy, mm, dd] = r.date.split('-').map(Number);
          const cIdx = classIndexMap.get(studentClassMap.get(r.studentId) ?? '') ?? 0;
          const d = new Date(yy, (mm || 1) - 1, dd || 1, 9, 10 + cIdx * 12, 0);
          return {
            ...r,
            savedAt: d.toISOString(),
            savedBy: r.savedBy ?? fallbackTeacherId,
          };
        });
        writeJSON<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, migrated);
      }
      return;
    }
  }

  const seed = generateSeedData();
  writeJSON<Teacher[]>(STORAGE_KEYS.TEACHERS, seed.teachers);
  writeJSON<ClassSection[]>(STORAGE_KEYS.CLASSES, seed.classes);
  writeJSON<Student[]>(STORAGE_KEYS.STUDENTS, seed.students);
  writeJSON<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, seed.attendance);
  writeJSON<FollowUp[]>(STORAGE_KEYS.FOLLOWUPS, seed.followUps);
  localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
}

export function resetAllDemoData(): void {
  const seed = generateSeedData();
  writeJSON<Teacher[]>(STORAGE_KEYS.TEACHERS, seed.teachers);
  writeJSON<ClassSection[]>(STORAGE_KEYS.CLASSES, seed.classes);
  writeJSON<Student[]>(STORAGE_KEYS.STUDENTS, seed.students);
  writeJSON<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, seed.attendance);
  writeJSON<FollowUp[]>(STORAGE_KEYS.FOLLOWUPS, seed.followUps);
  localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');

  // Keep session signed in as demo teacher if currently signed in as someone else that no longer exists
  const currentTeacherId = localStorage.getItem(STORAGE_KEYS.SESSION_TEACHER_ID);
  if (currentTeacherId && !seed.teachers.some((t) => t.id === currentTeacherId)) {
    localStorage.setItem(STORAGE_KEYS.SESSION_TEACHER_ID, seed.teachers[0].id);
  }
}

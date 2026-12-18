import { ClassSection, Teacher } from '../types';
import { hashPassword } from '../utils/hash';
import { ensureSeeded, readJSON, STORAGE_KEYS, writeJSON } from './storage';

export interface AuthResult {
  success: boolean;
  teacher?: Teacher;
  error?: string;
}

export const authService = {
  getCurrentTeacher(): Teacher | null {
    ensureSeeded();
    const teacherId = localStorage.getItem(STORAGE_KEYS.SESSION_TEACHER_ID);
    if (!teacherId) return null;
    const teachers = readJSON<Teacher[]>(STORAGE_KEYS.TEACHERS, []);
    return teachers.find((t) => t.id === teacherId) ?? null;
  },

  login(email: string, password: string): AuthResult {
    ensureSeeded();
    const normalizedEmail = email.trim().toLowerCase();
    const teachers = readJSON<Teacher[]>(STORAGE_KEYS.TEACHERS, []);
    const found = teachers.find((t) => t.email.toLowerCase() === normalizedEmail);

    if (!found) {
      return { success: false, error: 'No teacher account found with this email address.' };
    }

    const hashed = hashPassword(password);
    if (found.passwordHash !== hashed) {
      return { success: false, error: 'Incorrect password. Please check and try again.' };
    }

    localStorage.setItem(STORAGE_KEYS.SESSION_TEACHER_ID, found.id);
    return { success: true, teacher: found };
  },

  signup(name: string, email: string, password: string): AuthResult {
    ensureSeeded();
    const normalizedEmail = email.trim().toLowerCase();
    const teachers = readJSON<Teacher[]>(STORAGE_KEYS.TEACHERS, []);

    if (teachers.some((t) => t.email.toLowerCase() === normalizedEmail)) {
      return { success: false, error: 'An account with this email already exists. Please sign in.' };
    }

    const newTeacher: Teacher = {
      id: `teacher-${Date.now()}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: hashPassword(password),
    };

    teachers.push(newTeacher);
    writeJSON<Teacher[]>(STORAGE_KEYS.TEACHERS, teachers);

    // Ensure classes exist if this is a brand new teacher; associate existing school classes or keep shared classes visible
    const classes = readJSON<ClassSection[]>(STORAGE_KEYS.CLASSES, []);
    if (classes.length === 0) {
      writeJSON<ClassSection[]>(STORAGE_KEYS.CLASSES, [
        { id: 'class-8a', name: 'Class 8-A', teacherId: newTeacher.id },
      ]);
    }

    localStorage.setItem(STORAGE_KEYS.SESSION_TEACHER_ID, newTeacher.id);
    return { success: true, teacher: newTeacher };
  },

  logout(): void {
    localStorage.removeItem(STORAGE_KEYS.SESSION_TEACHER_ID);
  },
};

import { AttendanceRecord, ClassSection, FollowUp, Student } from '../types';
import { normalizePhoneDisplay } from '../utils/validation';
import { ensureSeeded, readJSON, STORAGE_KEYS, writeJSON } from './storage';

export interface CreateStudentInput {
  name: string;
  classId: string;
  rollNumber: string;
  parentName: string;
  parentPhone: string;
}

export interface UpdateStudentInput extends CreateStudentInput {
  id: string;
}

export const studentService = {
  getClasses(): ClassSection[] {
    ensureSeeded();
    return readJSON<ClassSection[]>(STORAGE_KEYS.CLASSES, []);
  },

  getAllStudents(): Student[] {
    ensureSeeded();
    return readJSON<Student[]>(STORAGE_KEYS.STUDENTS, []);
  },

  createStudent(input: CreateStudentInput): { success: boolean; student?: Student; error?: string } {
    const students = this.getAllStudents();
    const trimmedRoll = input.rollNumber.trim();

    const duplicate = students.find(
      (s) =>
        s.classId === input.classId &&
        s.rollNumber.trim().toLowerCase() === trimmedRoll.toLowerCase()
    );
    if (duplicate) {
      return {
        success: false,
        error: `Roll number "${trimmedRoll}" is already assigned to ${duplicate.name} in this class.`,
      };
    }

    const newStudent: Student = {
      id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim(),
      classId: input.classId,
      rollNumber: trimmedRoll,
      parentName: input.parentName.trim(),
      parentPhone: normalizePhoneDisplay(input.parentPhone),
    };

    const updated = [...students, newStudent];
    writeJSON<Student[]>(STORAGE_KEYS.STUDENTS, updated);
    return { success: true, student: newStudent };
  },

  updateStudent(input: UpdateStudentInput): { success: boolean; student?: Student; error?: string } {
    const students = this.getAllStudents();
    const trimmedRoll = input.rollNumber.trim();

    const duplicate = students.find(
      (s) =>
        s.classId === input.classId &&
        s.rollNumber.trim().toLowerCase() === trimmedRoll.toLowerCase() &&
        s.id !== input.id
    );
    if (duplicate) {
      return {
        success: false,
        error: `Roll number "${trimmedRoll}" is already assigned to ${duplicate.name} in this class.`,
      };
    }

    const idx = students.findIndex((s) => s.id === input.id);
    if (idx === -1) {
      return { success: false, error: 'Student not found.' };
    }

    const updatedStudent: Student = {
      ...students[idx],
      name: input.name.trim(),
      classId: input.classId,
      rollNumber: trimmedRoll,
      parentName: input.parentName.trim(),
      parentPhone: normalizePhoneDisplay(input.parentPhone),
    };

    const next = [...students];
    next[idx] = updatedStudent;
    writeJSON<Student[]>(STORAGE_KEYS.STUDENTS, next);
    return { success: true, student: updatedStudent };
  },

  deleteStudent(studentId: string): void {
    const students = this.getAllStudents().filter((s) => s.id !== studentId);
    writeJSON<Student[]>(STORAGE_KEYS.STUDENTS, students);

    // Cascade delete attendance and follow-ups for data hygiene
    const attendance = readJSON<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, []).filter(
      (a) => a.studentId !== studentId
    );
    writeJSON<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, attendance);

    const followUps = readJSON<FollowUp[]>(STORAGE_KEYS.FOLLOWUPS, []).filter(
      (f) => f.studentId !== studentId
    );
    writeJSON<FollowUp[]>(STORAGE_KEYS.FOLLOWUPS, followUps);
  },
};

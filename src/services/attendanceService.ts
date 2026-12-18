import { AttendanceRecord, AttendanceStatus } from '../types';
import {
  ensureSeeded,
  readJSON,
  STORAGE_KEYS,
  writeJSONStrict,
} from './storage';

export interface AttendanceEntryInput {
  studentId: string;
  status: AttendanceStatus;
}

export interface DeleteAttendanceTarget {
  date: string;
  studentIds: Set<string>;
}

export const attendanceService = {
  getAllRecords(): AttendanceRecord[] {
    ensureSeeded();
    return readJSON<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, []);
  },

  getRecordsForDate(date: string): AttendanceRecord[] {
    return this.getAllRecords().filter((r) => r.date === date);
  },

  getRecordsForStudent(studentId: string): AttendanceRecord[] {
    return this.getAllRecords()
      .filter((r) => r.studentId === studentId)
      .sort((a, b) => a.date.localeCompare(b.date));
  },

  /**
   * Upserts attendance records for a specific date enforcing uniqueness on (studentId + date).
   */
  saveBatchForDate(
    date: string,
    entries: AttendanceEntryInput[],
    savedBy?: string
  ): AttendanceRecord[] {
    const existing = this.getAllRecords();
    const entryMap = new Map<string, AttendanceStatus>();
    for (const entry of entries) {
      entryMap.set(entry.studentId, entry.status);
    }

    const updatedMap = new Map<string, AttendanceRecord>();
    for (const record of existing) {
      const key = `${record.studentId}::${record.date}`;
      updatedMap.set(key, record);
    }

    const nowISO = new Date().toISOString();

    for (const [studentId, status] of entryMap.entries()) {
      const key = `${studentId}::${date}`;
      const prior = updatedMap.get(key);
      if (prior) {
        updatedMap.set(key, {
          ...prior,
          status,
          savedAt: nowISO,
          savedBy: savedBy ?? prior.savedBy,
        });
      } else {
        updatedMap.set(key, {
          id: `att-${studentId}-${date}`,
          studentId,
          date,
          status,
          savedAt: nowISO,
          savedBy,
        });
      }
    }

    const nextAll = Array.from(updatedMap.values());
    writeJSONStrict<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, nextAll);
    return nextAll;
  },

  /**
   * Deletes records matching any (date + studentId) target, returning the updated list and the deleted snapshot.
   */
  deleteByTargets(targets: DeleteAttendanceTarget[]): {
    nextRecords: AttendanceRecord[];
    deletedRecords: AttendanceRecord[];
  } {
    const existing = this.getAllRecords();
    const deletedRecords: AttendanceRecord[] = [];
    const nextRecords: AttendanceRecord[] = [];

    for (const rec of existing) {
      const matches = targets.some(
        (t) => t.date === rec.date && t.studentIds.has(rec.studentId)
      );
      if (matches) {
        deletedRecords.push(rec);
      } else {
        nextRecords.push(rec);
      }
    }

    if (deletedRecords.length > 0) {
      writeJSONStrict<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, nextRecords);
    }

    return { nextRecords, deletedRecords };
  },

  /**
   * Deletes all attendance records for a set of studentIds (e.g., clearing a class's entire history).
   */
  deleteForStudents(studentIds: Set<string>): {
    nextRecords: AttendanceRecord[];
    deletedRecords: AttendanceRecord[];
  } {
    const existing = this.getAllRecords();
    const deletedRecords: AttendanceRecord[] = [];
    const nextRecords: AttendanceRecord[] = [];

    for (const rec of existing) {
      if (studentIds.has(rec.studentId)) {
        deletedRecords.push(rec);
      } else {
        nextRecords.push(rec);
      }
    }

    if (deletedRecords.length > 0) {
      writeJSONStrict<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, nextRecords);
    }

    return { nextRecords, deletedRecords };
  },

  /**
   * Restores previously deleted attendance records exactly as they were (for Undo),
   * enforcing uniqueness on (studentId + date).
   */
  restoreRecords(recordsToRestore: AttendanceRecord[]): AttendanceRecord[] {
    if (recordsToRestore.length === 0) return this.getAllRecords();

    const existing = this.getAllRecords();
    const map = new Map<string, AttendanceRecord>();

    for (const rec of existing) {
      map.set(`${rec.studentId}::${rec.date}`, rec);
    }
    for (const rec of recordsToRestore) {
      const key = `${rec.studentId}::${rec.date}`;
      if (!map.has(key)) {
        map.set(key, rec);
      }
    }

    const nextAll = Array.from(map.values());
    writeJSONStrict<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, nextAll);
    return nextAll;
  },
};

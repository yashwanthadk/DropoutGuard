import {
  AttendanceRecord,
  ClassSection,
  HistoryDaySummary,
  Student,
  Teacher,
} from '../types';
import { formatMonthYear } from '../utils/date';
import {
  ATTENDANCE_THRESHOLD,
  CONSECUTIVE_ABSENCE_THRESHOLD,
} from '../utils/risk';
import { readJSON, STORAGE_KEYS } from './storage';

export interface ClassSparklineSeries {
  classId: string;
  className: string;
  averageRate: number;
  latestRate: number | null;
  totalDays: number;
  points: { date: string; rate: number }[];
}

export interface SavedDayStudentRow {
  student: Student;
  record: AttendanceRecord;
}

export interface SavedDayDetail {
  classSection: ClassSection | null;
  date: string;
  rows: SavedDayStudentRow[];
  presentCount: number;
  absentCount: number;
  lateCount: number;
  totalCount: number;
  attendanceRate: number;
  lastSavedAt: string | null;
  savedByName: string | null;
}

/**
 * Computes which students are flagged At Risk as of each recorded date
 * using cumulative attendance up to that date (< 75% after >= 4 days, or >= 3 consecutive absences).
 */
function computeFlaggedStudentsByDate(
  records: AttendanceRecord[]
): Map<string, Set<string>> {
  const byStudent = new Map<string, AttendanceRecord[]>();
  for (const r of records) {
    const list = byStudent.get(r.studentId) || [];
    list.push(r);
    byStudent.set(r.studentId, list);
  }

  const flaggedByDate = new Map<string, Set<string>>();

  for (const [studentId, list] of byStudent.entries()) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    let totalDays = 0;
    let attendedDays = 0;
    let consecutiveAbsences = 0;

    for (const rec of sorted) {
      totalDays++;
      if (rec.status === 'Present' || rec.status === 'Late') {
        attendedDays++;
        consecutiveAbsences = 0;
      } else {
        consecutiveAbsences++;
      }

      const rate = Math.round((attendedDays / totalDays) * 100);
      const isLowRate = totalDays >= 4 && rate < ATTENDANCE_THRESHOLD;
      const isStreak = consecutiveAbsences >= CONSECUTIVE_ABSENCE_THRESHOLD;

      if (isLowRate || isStreak) {
        const set = flaggedByDate.get(rec.date) || new Set<string>();
        set.add(studentId);
        flaggedByDate.set(rec.date, set);
      }
    }
  }

  return flaggedByDate;
}

export const historyService = {
  /**
   * Groups attendance records by (classId, date) without duplicating storage.
   */
  getGroupedHistory(
    attendance: AttendanceRecord[],
    students: Student[],
    classes: ClassSection[]
  ): HistoryDaySummary[] {
    if (attendance.length === 0 || students.length === 0) return [];

    const studentMap = new Map(students.map((s) => [s.id, s]));
    const classMap = new Map(classes.map((c) => [c.id, c.name]));
    const flaggedByDate = computeFlaggedStudentsByDate(attendance);

    interface Bucket {
      date: string;
      classId: string;
      presentCount: number;
      absentCount: number;
      lateCount: number;
      lastSavedAt: string | null;
      lastSavedById: string | null;
      studentIds: Set<string>;
    }

    const buckets = new Map<string, Bucket>();

    for (const rec of attendance) {
      const student = studentMap.get(rec.studentId);
      if (!student) continue;

      const key = `${student.classId}::${rec.date}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          date: rec.date,
          classId: student.classId,
          presentCount: 0,
          absentCount: 0,
          lateCount: 0,
          lastSavedAt: null,
          lastSavedById: null,
          studentIds: new Set<string>(),
        };
        buckets.set(key, bucket);
      }

      bucket.studentIds.add(student.id);
      if (rec.status === 'Present') bucket.presentCount++;
      else if (rec.status === 'Late') bucket.lateCount++;
      else bucket.absentCount++;

      if (rec.savedAt && (!bucket.lastSavedAt || rec.savedAt > bucket.lastSavedAt)) {
        bucket.lastSavedAt = rec.savedAt;
        bucket.lastSavedById = rec.savedBy ?? null;
      }
    }

    const summaries: HistoryDaySummary[] = [];
    for (const [key, bucket] of buckets.entries()) {
      const totalCount =
        bucket.presentCount + bucket.absentCount + bucket.lateCount;
      const attended = bucket.presentCount + bucket.lateCount;
      const attendanceRate =
        totalCount > 0 ? Math.round((attended / totalCount) * 100) : 0;

      const flaggedOnDate = flaggedByDate.get(bucket.date);
      let atRiskStudentCount = 0;
      if (flaggedOnDate) {
        for (const sid of bucket.studentIds) {
          if (flaggedOnDate.has(sid)) atRiskStudentCount++;
        }
      }

      summaries.push({
        key,
        date: bucket.date,
        monthKey: bucket.date.slice(0, 7),
        monthLabel: formatMonthYear(bucket.date),
        classId: bucket.classId,
        className: classMap.get(bucket.classId) || 'Unassigned',
        presentCount: bucket.presentCount,
        absentCount: bucket.absentCount,
        lateCount: bucket.lateCount,
        totalCount,
        attendanceRate,
        lastSavedAt: bucket.lastSavedAt,
        lastSavedById: bucket.lastSavedById,
        hasAtRiskStudent: atRiskStudentCount > 0,
        atRiskStudentCount,
      });
    }

    return summaries.sort(
      (a, b) =>
        b.date.localeCompare(a.date) || a.className.localeCompare(b.className)
    );
  },

  /**
   * Returns daily attendance rate sparkline series per class.
   */
  getClassSparklines(
    history: HistoryDaySummary[],
    classes: ClassSection[],
    maxPoints: number = 30
  ): ClassSparklineSeries[] {
    return classes.map((cls) => {
      const points = history
        .filter((h) => h.classId === cls.id)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-maxPoints)
        .map((h) => ({ date: h.date, rate: h.attendanceRate }));

      const averageRate =
        points.length > 0
          ? Math.round(
              points.reduce((sum, p) => sum + p.rate, 0) / points.length
            )
          : 0;
      const latestRate =
        points.length > 0 ? points[points.length - 1].rate : null;

      return {
        classId: cls.id,
        className: cls.name,
        averageRate,
        latestRate,
        totalDays: points.length,
        points,
      };
    });
  },

  /**
   * Retrieves the read-only saved attendance roster for a given class and date.
   */
  getSavedDayDetail(
    classId: string,
    date: string,
    attendance: AttendanceRecord[],
    students: Student[],
    classes: ClassSection[]
  ): SavedDayDetail {
    const classSection = classes.find((c) => c.id === classId) ?? null;
    const classStudents = students
      .filter((s) => s.classId === classId)
      .sort((a, b) =>
        a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true })
      );

    const recordByStudent = new Map<string, AttendanceRecord>();
    for (const rec of attendance) {
      if (rec.date === date) {
        recordByStudent.set(rec.studentId, rec);
      }
    }

    const rows: SavedDayStudentRow[] = [];
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let lastSavedAt: string | null = null;
    let lastSavedById: string | null = null;

    for (const stu of classStudents) {
      const rec = recordByStudent.get(stu.id);
      if (!rec) continue;
      rows.push({ student: stu, record: rec });
      if (rec.status === 'Present') presentCount++;
      else if (rec.status === 'Late') lateCount++;
      else absentCount++;

      if (rec.savedAt && (!lastSavedAt || rec.savedAt > lastSavedAt)) {
        lastSavedAt = rec.savedAt;
        lastSavedById = rec.savedBy ?? null;
      }
    }

    const totalCount = rows.length;
    const attended = presentCount + lateCount;
    const attendanceRate =
      totalCount > 0 ? Math.round((attended / totalCount) * 100) : 0;

    let savedByName: string | null = null;
    if (lastSavedById) {
      const teachers = readJSON<Teacher[]>(STORAGE_KEYS.TEACHERS, []);
      savedByName = teachers.find((t) => t.id === lastSavedById)?.name ?? null;
    }

    return {
      classSection,
      date,
      rows,
      presentCount,
      absentCount,
      lateCount,
      totalCount,
      attendanceRate,
      lastSavedAt,
      savedByName,
    };
  },
};

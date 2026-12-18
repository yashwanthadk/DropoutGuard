import {
  AttendanceRecord,
  AtRiskEvaluation,
  WeeklyAttendanceBucket,
} from '../types';
import { formatShortDate, getWeekStartISO } from './date';

export const ATTENDANCE_THRESHOLD = 75;
export const CONSECUTIVE_ABSENCE_THRESHOLD = 3;

/**
 * Computes attendance metrics and automatic At-Risk flags for a student.
 * Rule: Present and Late count as attended; Absent counts as missed.
 * At-Risk if attendanceRate < 75% (when >= 1 recorded day) OR consecutiveAbsences >= 3.
 */
export function evaluateStudentRisk(records: AttendanceRecord[]): AtRiskEvaluation {
  if (records.length === 0) {
    return {
      isAtRisk: false,
      reasons: [],
      primaryReason: null,
      attendanceRate: 100,
      totalDays: 0,
      attendedDays: 0,
      presentDays: 0,
      lateDays: 0,
      absentDays: 0,
      consecutiveAbsences: 0,
      riskSeverityScore: 0,
    };
  }

  // Sort chronologically ascending
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));

  let presentDays = 0;
  let lateDays = 0;
  let absentDays = 0;

  for (const r of sorted) {
    if (r.status === 'Present') presentDays++;
    else if (r.status === 'Late') lateDays++;
    else absentDays++;
  }

  const totalDays = sorted.length;
  const attendedDays = presentDays + lateDays;
  const attendanceRate = Math.round((attendedDays / totalDays) * 100);

  // Consecutive absences counting backward from the most recent recorded day
  let consecutiveAbsences = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].status === 'Absent') {
      consecutiveAbsences++;
    } else {
      break;
    }
  }

  // Also check if there was any streak of >= 3 consecutive absences inside the period?
  // Note: Current/trailing consecutive absences is the strongest real-time indicator,
  // and checking max streak ensures historical streaks in the selected window aren't ignored if a student returned for 1 day,
  // wait: let's check both trailing streak (if active) and max streak:
  // Actually in dropout tracking, "3 or more consecutive absences" most commonly means current streak OR any streak in window.
  // Let's report the active consecutive absence streak if >= 3, or max streak if >= 3 and active is 0!
  let maxConsecutiveAbsences = 0;
  let running = 0;
  for (const r of sorted) {
    if (r.status === 'Absent') {
      running++;
      if (running > maxConsecutiveAbsences) maxConsecutiveAbsences = running;
    } else {
      running = 0;
    }
  }

  const streakToReport = consecutiveAbsences >= CONSECUTIVE_ABSENCE_THRESHOLD
    ? consecutiveAbsences
    : maxConsecutiveAbsences;

  const reasons: string[] = [];
  if (attendanceRate < ATTENDANCE_THRESHOLD) {
    reasons.push(`Attendance ${attendanceRate}%`);
  }
  if (consecutiveAbsences >= CONSECUTIVE_ABSENCE_THRESHOLD) {
    reasons.push(`${consecutiveAbsences} consecutive absences`);
  } else if (maxConsecutiveAbsences >= CONSECUTIVE_ABSENCE_THRESHOLD) {
    reasons.push(`${maxConsecutiveAbsences} consecutive absences in period`);
  }

  const isAtRisk = reasons.length > 0;
  const primaryReason = reasons[0] ?? null;

  // Higher score = more urgent attention needed
  const rateDeficit = Math.max(0, ATTENDANCE_THRESHOLD - attendanceRate);
  const riskSeverityScore =
    (consecutiveAbsences >= CONSECUTIVE_ABSENCE_THRESHOLD ? consecutiveAbsences * 25 : 0) +
    (maxConsecutiveAbsences >= CONSECUTIVE_ABSENCE_THRESHOLD ? maxConsecutiveAbsences * 8 : 0) +
    rateDeficit * 2 +
    absentDays;

  return {
    isAtRisk,
    reasons,
    primaryReason,
    attendanceRate,
    totalDays,
    attendedDays,
    presentDays,
    lateDays,
    absentDays,
    consecutiveAbsences: consecutiveAbsences > 0 ? consecutiveAbsences : streakToReport >= CONSECUTIVE_ABSENCE_THRESHOLD ? streakToReport : 0,
    riskSeverityScore,
  };
}

/**
 * Builds up to 6 recent weekly buckets for sparkline visualization.
 */
export function buildWeeklyBuckets(records: AttendanceRecord[], maxWeeks: number = 6): WeeklyAttendanceBucket[] {
  if (records.length === 0) return [];

  const map = new Map<string, { present: number; late: number; absent: number }>();

  for (const r of records) {
    const weekStart = getWeekStartISO(r.date);
    const current = map.get(weekStart) || { present: 0, late: 0, absent: 0 };
    if (r.status === 'Present') current.present++;
    else if (r.status === 'Late') current.late++;
    else current.absent++;
    map.set(weekStart, current);
  }

  const sortedWeeks = Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-maxWeeks);

  return sortedWeeks.map(([startDate, counts]) => {
    const totalCount = counts.present + counts.late + counts.absent;
    const attended = counts.present + counts.late;
    const rate = totalCount > 0 ? Math.round((attended / totalCount) * 100) : 0;
    return {
      weekLabel: formatShortDate(startDate),
      startDate,
      rate,
      presentCount: counts.present,
      lateCount: counts.late,
      absentCount: counts.absent,
      totalCount,
    };
  });
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late';

export type FollowUpActionType = 'Call Parent' | 'Counselling' | 'Home Visit';

export type FollowUpStatus = 'Open' | 'Resolved';

export interface Teacher {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
}

export interface ClassSection {
  id: string;
  name: string;
  teacherId: string;
}

export interface Student {
  id: string;
  name: string;
  classId: string;
  rollNumber: string;
  parentName: string;
  parentPhone: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  savedAt?: string; // ISO timestamp
  savedBy?: string; // teacherId
}

export interface FollowUp {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  actionType: FollowUpActionType;
  notes: string;
  status: FollowUpStatus;
  createdAt: string;
}

export interface AtRiskEvaluation {
  isAtRisk: boolean;
  reasons: string[];
  primaryReason: string | null;
  attendanceRate: number;
  totalDays: number;
  attendedDays: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  consecutiveAbsences: number;
  riskSeverityScore: number;
}

export interface WeeklyAttendanceBucket {
  weekLabel: string;
  startDate: string;
  rate: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  totalCount: number;
}

export interface StudentWithMetrics extends Student {
  className: string;
  metrics: AtRiskEvaluation;
  weeklyPattern: WeeklyAttendanceBucket[];
  openFollowUpsCount: number;
  totalFollowUpsCount: number;
  lastFollowUpDate: string | null;
}

export interface HistoryDaySummary {
  key: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g., December 2026
  classId: string;
  className: string;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  totalCount: number;
  attendanceRate: number;
  lastSavedAt: string | null;
  lastSavedById: string | null;
  hasAtRiskStudent: boolean;
  atRiskStudentCount: number;
}

export interface SavedAttendanceTarget {
  classId: string;
  date: string;
}

export type PageRoute =
  | 'dashboard'
  | 'attendance'
  | 'history'
  | 'saved-attendance'
  | 'students'
  | 'trends'
  | 'settings';

export type DateRangePreset = '7d' | '14d' | '30d' | 'all';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
  note?: string;
  durationMs?: number;
  action?: ToastAction;
}

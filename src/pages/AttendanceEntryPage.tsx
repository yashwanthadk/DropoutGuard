import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCheck,
  Info,
  Keyboard,
  Save,
  Users,
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { useAppData } from '../hooks/useAppData';
import { AttendanceStatus } from '../types';
import { formatDisplayDate, getTodayISO, isFutureDate } from '../utils/date';

const STATUS_OPTIONS: AttendanceStatus[] = ['Present', 'Absent', 'Late'];

export function AttendanceEntryPage() {
  const {
    classes,
    students,
    attendance,
    saveAttendanceBatch,
    setActiveRoute,
    openSavedAttendanceView,
    attendanceEntryTarget,
    clearAttendanceEntryTarget,
  } = useAppData();

  const todayISO = getTodayISO();
  const [selectedClassId, setSelectedClassId] = useState<string>(
    attendanceEntryTarget?.classId || classes[0]?.id || ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    attendanceEntryTarget?.date || todayISO
  );
  const [dateError, setDateError] = useState<string | null>(null);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus | undefined>>({});
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (attendanceEntryTarget) {
      setSelectedClassId(attendanceEntryTarget.classId);
      setSelectedDate(attendanceEntryTarget.date);
      setDateError(null);
      clearAttendanceEntryTarget();
    }
  }, [attendanceEntryTarget, clearAttendanceEntryTarget]);

  useEffect(() => {
    if (!selectedClassId && classes.length > 0) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  const classStudents = useMemo(() => {
    return students
      .filter((s) => s.classId === selectedClassId)
      .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true }));
  }, [selectedClassId, students]);

  // Existing saved records for this class and date
  const savedForDateMap = useMemo(() => {
    const map: Record<string, AttendanceStatus> = {};
    const classStudentIds = new Set(classStudents.map((s) => s.id));
    for (const rec of attendance) {
      if (rec.date === selectedDate && classStudentIds.has(rec.studentId)) {
        map[rec.studentId] = rec.status;
      }
    }
    return map;
  }, [attendance, classStudents, selectedDate]);

  const alreadyHasSavedAttendance = Object.keys(savedForDateMap).length > 0;

  // Sync draft statuses when class or date changes
  useEffect(() => {
    setDraftStatuses({ ...savedForDateMap });
    setHasUnsavedChanges(false);
    setFocusedIndex(0);
  }, [selectedClassId, selectedDate, savedForDateMap]);

  // Live summary counts
  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let notMarked = 0;

    for (const s of classStudents) {
      const status = draftStatuses[s.id];
      if (status === 'Present') present++;
      else if (status === 'Absent') absent++;
      else if (status === 'Late') late++;
      else notMarked++;
    }

    return { present, absent, late, notMarked };
  }, [classStudents, draftStatuses]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setDraftStatuses((prev) => ({ ...prev, [studentId]: status }));
    setHasUnsavedChanges(true);
  };

  const handleMarkAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    for (const s of classStudents) {
      next[s.id] = 'Present';
    }
    setDraftStatuses(next);
    setHasUnsavedChanges(true);
  };

  const handleDateChange = (nextDate: string) => {
    if (!nextDate) return;
    if (isFutureDate(nextDate)) {
      setDateError('Future dates cannot be marked. Select today or an earlier date.');
      return;
    }
    setDateError(null);
    setSelectedDate(nextDate);
  };

  const handleSave = async () => {
    if (isFutureDate(selectedDate)) {
      setDateError('Future dates cannot be marked.');
      return;
    }

    const entries = classStudents
      .filter((s) => draftStatuses[s.id] !== undefined)
      .map((s) => ({
        studentId: s.id,
        status: draftStatuses[s.id] as AttendanceStatus,
      }));

    if (entries.length === 0 || isSaving) return;

    setIsSaving(true);
    try {
      await saveAttendanceBatch(selectedDate, entries);
      setHasUnsavedChanges(false);
    } finally {
      setIsSaving(false);
    }
  };

  // Keyboard shortcuts: P / A / L marks focused row and advances; ArrowUp/ArrowDown moves focus
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (classStudents.length === 0) return;

      const key = e.key.toLowerCase();
      const clampedIndex = Math.max(0, Math.min(focusedIndex, classStudents.length - 1));
      const activeStudent = classStudents[clampedIndex];

      if (key === 'p' || key === 'a' || key === 'l') {
        e.preventDefault();
        const status: AttendanceStatus =
          key === 'p' ? 'Present' : key === 'a' ? 'Absent' : 'Late';
        setStudentStatus(activeStudent.id, status);
        if (clampedIndex < classStudents.length - 1) {
          setFocusedIndex(clampedIndex + 1);
        }
      } else if (e.key === 'ArrowDown' || key === 'j') {
        e.preventDefault();
        setFocusedIndex((prev) => Math.min(classStudents.length - 1, prev + 1));
      } else if (e.key === 'ArrowUp' || key === 'k') {
        e.preventDefault();
        setFocusedIndex((prev) => Math.max(0, prev - 1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [classStudents, focusedIndex]);

  const markedCount = classStudents.length - counts.notMarked;

  return (
    <div className="space-y-5">
      {/* Controls & Date/Class Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:flex md:items-end">
            <div>
              <label
                htmlFor="att-class"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Class section
              </label>
              <select
                id="att-class"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 sm:w-48 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="att-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Attendance date
              </label>
              <input
                id="att-date"
                type="date"
                max={todayISO}
                value={selectedDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 sm:w-44 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleMarkAllPresent}
              disabled={classStudents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <CheckCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Mark all present</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={markedCount === 0 || Boolean(dateError) || isSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-700 whitespace-nowrap shrink-0"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>
                {isSaving
                  ? 'Saving...'
                  : alreadyHasSavedAttendance
                    ? 'Update Attendance'
                    : 'Save Attendance'}
              </span>
            </button>
          </div>
        </div>

        {dateError && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{dateError}</span>
          </div>
        )}

        {alreadyHasSavedAttendance && !dateError && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-900 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-200">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>
                Attendance is already saved for <strong>{formatDisplayDate(selectedDate)}</strong>. Saving will update existing records without creating duplicates.
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {hasUnsavedChanges && (
                <span className="font-medium text-amber-700 dark:text-amber-300">
                  Unsaved edits
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  openSavedAttendanceView(selectedClassId, selectedDate, 'attendance')
                }
                className="inline-flex items-center gap-1 font-semibold text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-teal-300 whitespace-nowrap"
              >
                <span>View saved sheet</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live Summary Strip + Keyboard Shortcut Hint */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Present</p>
          <p className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {counts.present}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-red-700 dark:text-red-400">Absent</p>
          <p className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {counts.absent}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Late</p>
          <p className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {counts.late}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Not Marked</p>
          <p className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {counts.notMarked}
          </p>
        </div>
      </div>

      {/* Keyboard Shortcuts Bar */}
      <div className="hidden items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600 sm:flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <Keyboard className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>
            Quick keys: Press <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">P</kbd> Present,{' '}
            <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">A</kbd> Absent,{' '}
            <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">L</kbd> Late to mark highlighted student and advance. Use{' '}
            <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">↑</kbd>{' '}
            <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">↓</kbd> to move.
          </span>
        </div>
        <span className="font-mono tabular-nums">
          {markedCount}/{classStudents.length} marked
        </span>
      </div>

      {/* Student Roster Entry List */}
      {classStudents.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No students in this class"
          description="Add students to this class section before taking daily attendance."
          action={{
            label: 'Manage Students',
            onClick: () => setActiveRoute('students'),
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {classStudents.map((student, index) => {
              const currentStatus = draftStatuses[student.id];
              const isFocused = index === focusedIndex;

              return (
                <div
                  key={student.id}
                  onClick={() => setFocusedIndex(index)}
                  className={`flex flex-col justify-between gap-3 px-4 py-3 transition-colors sm:flex-row sm:items-center ${
                    isFocused
                      ? 'bg-teal-50/50 dark:bg-teal-950/20'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-16 shrink-0 font-mono text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                      {student.rollNumber}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {student.name}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {student.parentName} · {student.parentPhone}
                      </p>
                    </div>
                  </div>

                  {/* Segmented Control: Present / Absent / Late */}
                  <div
                    role="group"
                    aria-label={`Attendance status for ${student.name}`}
                    className="inline-grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 sm:w-64 shrink-0 dark:bg-slate-800"
                  >
                    {STATUS_OPTIONS.map((option) => {
                      const isSelected = currentStatus === option;
                      let activeStyles = '';
                      if (isSelected) {
                        if (option === 'Present') {
                          activeStyles =
                            'bg-emerald-600 text-white shadow-xs dark:bg-emerald-600';
                        } else if (option === 'Absent') {
                          activeStyles = 'bg-red-600 text-white shadow-xs dark:bg-red-600';
                        } else {
                          activeStyles =
                            'bg-amber-500 text-white shadow-xs dark:bg-amber-600';
                        }
                      } else {
                        activeStyles =
                          'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white';
                      }

                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFocusedIndex(index);
                            setStudentStatus(student.id, option);
                          }}
                          aria-pressed={isSelected}
                          className={`flex items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-teal-600 whitespace-nowrap ${activeStyles}`}
                        >
                          {isSelected && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                          <span>{option}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

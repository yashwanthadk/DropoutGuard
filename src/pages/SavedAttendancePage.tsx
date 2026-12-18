import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  XCircle,
} from 'lucide-react';
import { TableSkeleton } from '../components/ui/Skeleton';
import { useAppData } from '../hooks/useAppData';
import { historyService } from '../services/historyService';
import {
  formatDayName,
  formatDisplayDate,
  formatSavedTimestamp,
  getTodayISO,
  isFutureDate,
} from '../utils/date';

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function SavedAttendancePage() {
  const {
    isLoading,
    classes,
    students,
    attendance,
    savedViewTarget,
    savedViewOrigin,
    setActiveRoute,
    openAttendanceEntryForDay,
    addToast,
  } = useAppData();

  const todayISO = getTodayISO();
  const [selectedClassId, setSelectedClassId] = useState<string>(
    savedViewTarget?.classId || classes[0]?.id || ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    savedViewTarget?.date || todayISO
  );
  const [dateError, setDateError] = useState<string | null>(null);

  useEffect(() => {
    if (savedViewTarget) {
      setSelectedClassId(savedViewTarget.classId);
      setSelectedDate(savedViewTarget.date);
      setDateError(null);
    }
  }, [savedViewTarget]);

  const detail = useMemo(() => {
    if (!selectedClassId || !selectedDate) {
      return {
        classSection: null,
        date: selectedDate,
        rows: [],
        presentCount: 0,
        absentCount: 0,
        lateCount: 0,
        totalCount: 0,
        attendanceRate: 0,
        lastSavedAt: null,
        savedByName: null,
      };
    }
    return historyService.getSavedDayDetail(
      selectedClassId,
      selectedDate,
      attendance,
      students,
      classes
    );
  }, [attendance, classes, selectedClassId, selectedDate, students]);

  const handleDateChange = (nextDate: string) => {
    if (!nextDate) return;
    if (isFutureDate(nextDate)) {
      setDateError('Future dates cannot be viewed. Select today or an earlier date.');
      return;
    }
    setDateError(null);
    setSelectedDate(nextDate);
  };

  const handleExportCsv = () => {
    if (detail.rows.length === 0) return;

    const header = ['Roll Number', 'Name', 'Status', 'Date'];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...detail.rows.map(({ student, record }) =>
        [
          student.rollNumber,
          student.name,
          record.status,
          record.date,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    const csvContent = lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const classSlug = (detail.classSection?.name || 'class')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const filename = `attendance-${classSlug}-${selectedDate}.csv`;

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    addToast({
      type: 'success',
      title: 'CSV exported',
      description: `Downloaded ${detail.rows.length} records as ${filename}.`,
    });
  };

  if (isLoading) {
    return <TableSkeleton rows={8} />;
  }

  return (
    <div className="space-y-5">
      {/* Top Action & Selector Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <button
              type="button"
              onClick={() =>
                setActiveRoute(
                  savedViewOrigin === 'attendance' ? 'attendance' : 'history'
                )
              }
              className="inline-flex h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>
                {savedViewOrigin === 'attendance'
                  ? 'Back to Entry'
                  : 'Back to History'}
              </span>
            </button>

            <div>
              <label
                htmlFor="saved-class"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Class section
              </label>
              <select
                id="saved-class"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="mt-1.5 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
                htmlFor="saved-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Date
              </label>
              <input
                id="saved-date"
                type="date"
                max={todayISO}
                value={selectedDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="mt-1.5 block rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={detail.rows.length === 0 || Boolean(dateError)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export as CSV</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openAttendanceEntryForDay(selectedClassId, selectedDate)
              }
              disabled={!selectedClassId || Boolean(dateError)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-700 whitespace-nowrap shrink-0"
            >
              <Edit3 className="h-4 w-4" aria-hidden="true" />
              <span>Edit this day</span>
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

        {detail.rows.length > 0 && !dateError && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {detail.classSection?.name}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {formatDisplayDate(selectedDate)} ({formatDayName(selectedDate)})
            </span>
            <span aria-hidden="true">·</span>
            <span>Last saved: {formatSavedTimestamp(detail.lastSavedAt)}</span>
            {detail.savedByName && (
              <>
                <span aria-hidden="true">·</span>
                <span>Recorded by {detail.savedByName}</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Empty State or Populated Sheet */}
      {detail.rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <CalendarCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
            No attendance saved for this day
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
            No attendance records exist for{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {detail.classSection?.name || 'this class'}
            </strong>{' '}
            on{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {formatDisplayDate(selectedDate)}
            </strong>
            . They may have been deleted or not marked yet.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveRoute('history')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to History</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openAttendanceEntryForDay(selectedClassId, selectedDate)
              }
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-700 whitespace-nowrap shrink-0"
            >
              Mark attendance for this day
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Present
              </p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {detail.presentCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-red-700 dark:text-red-400">
                Absent
              </p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {detail.absentCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                Late
              </p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {detail.lateCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Attendance Rate
              </p>
              <p
                className={`mt-1 font-display text-xl font-bold tabular-nums ${
                  detail.attendanceRate < 75
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {detail.attendanceRate}%
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Present + Late counted
              </p>
            </div>
          </div>

          {/* Read-only Student Attendance Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <th className="px-4 py-3 w-32">Roll No.</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3 text-right">Saved Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {detail.rows.map(({ student, record }) => {
                    const StatusIcon =
                      record.status === 'Present'
                        ? CheckCircle2
                        : record.status === 'Late'
                          ? Clock
                          : XCircle;
                    const statusStyle =
                      record.status === 'Present'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : record.status === 'Late'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-red-700 dark:text-red-400';

                    return (
                      <tr
                        key={record.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/30"
                      >
                        <td className="px-4 py-2.5 font-mono text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-300">
                          {student.rollNumber}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap dark:text-slate-100">
                          {student.name}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusStyle}`}
                          >
                            <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{record.status}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

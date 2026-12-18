import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Info,
  TrendingUp,
} from 'lucide-react';
import { AtRiskBadge } from '../components/ui/AtRiskBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { TableSkeleton } from '../components/ui/Skeleton';
import { useAppData } from '../hooks/useAppData';
import { DateRangePreset } from '../types';

const DATE_RANGE_OPTIONS: { id: DateRangePreset; label: string }[] = [
  { id: '7d', label: 'Last 7 days' },
  { id: '14d', label: 'Last 14 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'all', label: 'All recorded' },
];

export function TrendsPage() {
  const {
    isLoading,
    classes,
    openStudentDrawer,
    getStudentsWithMetrics,
  } = useAppData();

  const [classFilter, setClassFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRangePreset>('30d');
  const [atRiskOnly, setAtRiskOnly] = useState<boolean>(false);

  const enrichedStudents = useMemo(
    () => getStudentsWithMetrics(dateRange),
    [dateRange, getStudentsWithMetrics]
  );

  const filtered = useMemo(() => {
    return enrichedStudents
      .filter((s) => {
        if (classFilter !== 'all' && s.classId !== classFilter) return false;
        if (atRiskOnly && !s.metrics.isAtRisk) return false;
        return true;
      })
      .sort((a, b) => {
        // Sort flagged students first by severity, then by ascending attendance rate
        if (a.metrics.isAtRisk !== b.metrics.isAtRisk) {
          return a.metrics.isAtRisk ? -1 : 1;
        }
        if (a.metrics.attendanceRate !== b.metrics.attendanceRate) {
          return a.metrics.attendanceRate - b.metrics.attendanceRate;
        }
        return a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true });
      });
  }, [atRiskOnly, classFilter, enrichedStudents]);

  if (isLoading) {
    return <TableSkeleton rows={8} />;
  }

  return (
    <div className="space-y-5">
      {/* Explicit Attendance Calculation & Risk Rule Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
        <p>
          <strong>Attendance Rule:</strong> Both <strong>Present</strong> and <strong>Late</strong> count as attended days when calculating attendance percentage. Students are automatically flagged <strong>At Risk</strong> when attendance falls below <strong>75%</strong> over the selected period or upon reaching <strong>3 or more consecutive absences</strong>. Click any student row to inspect their full attendance calendar and follow-up log.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter trends by class"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">All Classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setAtRiskOnly((prev) => !prev)}
            aria-pressed={atRiskOnly}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              atRiskOnly
                ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>At Risk Only</span>
          </button>
        </div>

        {/* Date Range Segmented Control */}
        <div
          role="group"
          aria-label="Date range filter"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
        >
          {DATE_RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDateRange(opt.id)}
              aria-pressed={dateRange === opt.id}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                dateRange === opt.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Trends Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="h-5 w-5" />}
          title="No matching student trends"
          description="No students matched your current class and risk filter."
          action={{
            label: 'Show all students',
            onClick: () => {
              setClassFilter('all');
              setAtRiskOnly(false);
            },
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3 text-right">Attendance %</th>
                  <th className="px-4 py-3 text-right">Absences</th>
                  <th className="px-4 py-3">Last 6 Weeks</th>
                  <th className="px-4 py-3">Risk Status</th>
                  <th className="px-4 py-3 text-right">Follow-ups</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((student) => {
                  const rate = student.metrics.attendanceRate;
                  return (
                    <tr
                      key={student.id}
                      onClick={() => openStudentDrawer(student.id, 'overview')}
                      className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {student.name}
                        </div>
                        <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {student.rollNumber}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap dark:text-slate-300">
                        {student.className}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            rate < 75
                              ? 'text-rose-600 dark:text-rose-400'
                              : rate < 85
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {student.metrics.totalDays > 0 ? `${rate}%` : '—'}
                        </span>
                        <span className="ml-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                          ({student.metrics.attendedDays}/{student.metrics.totalDays})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap dark:text-slate-300">
                        {student.metrics.absentDays}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {/* 6-week mini bar sparkline */}
                        {student.weeklyPattern.length > 0 ? (
                          <div
                            className="flex h-6 items-end gap-1"
                            aria-label="Last 6 weeks attendance pattern"
                          >
                            {student.weeklyPattern.map((wk) => {
                              const barColor =
                                wk.rate < 75
                                  ? 'bg-rose-500'
                                  : wk.rate < 88
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500';
                              return (
                                <div
                                  key={wk.startDate}
                                  title={`Week of ${wk.weekLabel}: ${wk.rate}% (${wk.presentCount + wk.lateCount}/${wk.totalCount} days)`}
                                  className="flex h-full w-3 items-end rounded-xs bg-slate-100 dark:bg-slate-800"
                                >
                                  <div
                                    className={`w-full rounded-xs transition-all ${barColor}`}
                                    style={{ height: `${Math.max(12, wk.rate)}%` }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {student.metrics.isAtRisk ? (
                          <AtRiskBadge reason={student.metrics.primaryReason} />
                        ) : (
                          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            Nominal
                          </span>
                        )}
                      </td>
                      <td
                        className="px-4 py-3 text-right whitespace-nowrap"
                        onClick={(e) => {
                          e.stopPropagation();
                          openStudentDrawer(student.id, 'followups');
                        }}
                      >
                        {student.totalFollowUpsCount === 0 ? (
                          <button
                            type="button"
                            className={`text-xs font-medium hover:underline ${
                              student.metrics.isAtRisk
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {student.metrics.isAtRisk ? 'None yet · Add' : 'None'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="font-mono text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
                          >
                            {student.openFollowUpsCount > 0
                              ? `${student.openFollowUpsCount} open`
                              : `${student.totalFollowUpsCount} resolved`}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  ClipboardList,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AtRiskBadge } from '../components/ui/AtRiskBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import {
  AIET_CAMPUS_ALT,
  AIET_CAMPUS_SRC,
  INSTITUTION_NAME,
} from '../constants/branding';
import { useAppData } from '../hooks/useAppData';
import { formatShortDate, getTodayISO } from '../utils/date';

const STATUS_COLORS = {
  Present: '#16a34a',
  Late: '#d97706',
  Absent: '#dc2626',
};

export function DashboardPage() {
  const {
    isLoading,
    currentTeacher,
    theme,
    classes,
    students,
    attendance,
    followUps,
    setActiveRoute,
    openStudentDrawer,
    getStudentsWithMetrics,
  } = useAppData();

  const metricsData = useMemo(
    () => getStudentsWithMetrics('30d'),
    [getStudentsWithMetrics]
  );

  const todayISO = getTodayISO();

  const summary = useMemo(() => {
    const totalStudents = students.length;
    const atRiskStudents = metricsData.filter((s) => s.metrics.isAtRisk);
    const openFollowUps = followUps.filter((f) => f.status === 'Open').length;

    const todayRecords = attendance.filter((a) => a.date === todayISO);
    let todayRate: number | null = null;
    if (todayRecords.length > 0) {
      const attended = todayRecords.filter(
        (r) => r.status === 'Present' || r.status === 'Late'
      ).length;
      todayRate = Math.round((attended / todayRecords.length) * 100);
    }

    return {
      totalStudents,
      atRiskCount: atRiskStudents.length,
      openFollowUps,
      todayRate,
      todayMarkedCount: todayRecords.length,
    };
  }, [attendance, followUps, metricsData, students.length, todayISO]);

  // Class-wise attendance % (30d)
  const classChartData = useMemo(() => {
    return classes.map((cls) => {
      const clsStudents = metricsData.filter((s) => s.classId === cls.id);
      const totalDays = clsStudents.reduce((sum, s) => sum + s.metrics.totalDays, 0);
      const attendedDays = clsStudents.reduce((sum, s) => sum + s.metrics.attendedDays, 0);
      const rate = totalDays > 0 ? Math.round((attendedDays / totalDays) * 100) : 0;
      const atRisk = clsStudents.filter((s) => s.metrics.isAtRisk).length;
      return {
        name: cls.name.replace('Class ', ''),
        fullName: cls.name,
        rate,
        students: clsStudents.length,
        atRisk,
      };
    });
  }, [classes, metricsData]);

  // Last 30 recorded days trend
  const dailyTrendData = useMemo(() => {
    const byDate = new Map<string, { attended: number; total: number }>();
    for (const rec of attendance) {
      const current = byDate.get(rec.date) || { attended: 0, total: 0 };
      current.total++;
      if (rec.status === 'Present' || rec.status === 'Late') {
        current.attended++;
      }
      byDate.set(rec.date, current);
    }

    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-30)
      .map(([date, counts]) => ({
        date,
        label: formatShortDate(date),
        rate: counts.total > 0 ? Math.round((counts.attended / counts.total) * 100) : 0,
        total: counts.total,
      }));
  }, [attendance]);

  // Overall status breakdown
  const statusDonutData = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;

    for (const rec of attendance) {
      if (rec.status === 'Present') present++;
      else if (rec.status === 'Late') late++;
      else absent++;
    }

    const total = present + late + absent;
    return {
      total,
      items: [
        { name: 'Present', value: present, color: STATUS_COLORS.Present },
        { name: 'Late', value: late, color: STATUS_COLORS.Late },
        { name: 'Absent', value: absent, color: STATUS_COLORS.Absent },
      ].filter((d) => d.value > 0),
    };
  }, [attendance]);

  // Prioritized "Needs attention" list
  const needsAttention = useMemo(() => {
    return metricsData
      .filter((s) => s.metrics.isAtRisk)
      .sort((a, b) => {
        // Prioritize students with NO follow-ups yet, then by severity score
        const aUnaddressed = a.totalFollowUpsCount === 0 ? 1 : 0;
        const bUnaddressed = b.totalFollowUpsCount === 0 ? 1 : 0;
        if (aUnaddressed !== bUnaddressed) return bUnaddressed - aUnaddressed;
        return b.metrics.riskSeverityScore - a.metrics.riskSeverityScore;
      })
      .slice(0, 6);
  }, [metricsData]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  const welcomeBanner = (
    <section
      aria-label="Campus welcome banner"
      className="relative h-40 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-44 dark:border-slate-800 dark:bg-slate-900"
    >
      <img
        src={AIET_CAMPUS_SRC}
        alt={AIET_CAMPUS_ALT}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/85 to-white/45 dark:from-slate-950/92 dark:via-slate-950/82 dark:to-slate-950/45"
      />
      <div className="relative z-10 flex h-full flex-col justify-center px-5 sm:px-7">
        <p className="text-xs font-semibold tracking-wide text-teal-800 dark:text-teal-300">
          {INSTITUTION_NAME}
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
          Welcome, {currentTeacher?.name ?? 'Teacher'}
        </h2>
        <p className="mt-1.5 max-w-xl text-xs text-slate-700 sm:text-sm dark:text-slate-300">
          Track daily class attendance, spot early dropout signals, and coordinate student follow-ups.
        </p>
      </div>
    </section>
  );

  if (students.length === 0) {
    return (
      <div className="space-y-6">
        {welcomeBanner}
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No students enrolled yet"
          description="Add students to your classes to start recording attendance and monitoring dropout risk."
          action={{
            label: 'Go to Students',
            onClick: () => setActiveRoute('students'),
          }}
        />
      </div>
    );
  }

  const axisTickColor = theme === 'dark' ? '#94a3b8' : '#64748b';
  const gridStrokeColor = theme === 'dark' ? '#1e293b' : '#f1f5f9';
  const tooltipBg = theme === 'dark' ? '#0f172a' : '#ffffff';
  const tooltipBorder = theme === 'dark' ? '#334155' : '#e2e8f0';
  const tooltipText = theme === 'dark' ? '#f8fafc' : '#0f172a';

  return (
    <div className="space-y-6">
      {welcomeBanner}

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Students
            </span>
            <Users className="h-4 w-4 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          </div>
          <p className="mt-2.5 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {summary.totalStudents}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {classes.length} active {classes.length === 1 ? 'class' : 'classes'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              At-Risk Students
            </span>
            <AlertTriangle className="h-4 w-4 text-rose-500" aria-hidden="true" />
          </div>
          <p className="mt-2.5 font-display text-2xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {summary.atRiskCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Below 75% or 3+ consecutive absences
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Open Follow-ups
            </span>
            <ClipboardList className="h-4 w-4 text-amber-500" aria-hidden="true" />
          </div>
          <p className="mt-2.5 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {summary.openFollowUps}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Active parent or counselling actions
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Today&apos;s Attendance Rate
            </span>
            <CalendarCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          </div>
          <p className="mt-2.5 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {summary.todayRate !== null ? `${summary.todayRate}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.todayRate !== null ? (
              `${summary.todayMarkedCount} of ${summary.totalStudents} students marked`
            ) : (
              <button
                type="button"
                onClick={() => setActiveRoute('attendance')}
                className="font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                Mark today&apos;s attendance
              </button>
            )}
          </p>
        </div>
      </div>

      {/* Charts Row: 30-Day Trend (2 cols) + Status Breakdown Donut (1 col) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                30-Day Attendance Trend
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                School-wide daily attendance rate (Present + Late counted as attended)
              </p>
            </div>
          </div>

          <div className="mt-4 h-64 w-full">
            {dailyTrendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyTrendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStrokeColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    domain={[50, 100]}
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val) => `${val}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '8px',
                      color: tooltipText,
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown) => [`${value}%`, 'Attendance Rate']}
                  />
                  <Line
                    type="monotone"
                    dataKey="rate"
                    stroke="#0f766e"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5, fill: '#0f766e' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                No attendance logs recorded yet.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Attendance Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Cumulative distribution across {statusDonutData.total.toLocaleString()} entries
          </p>

          <div className="mt-3 h-48 w-full">
            {statusDonutData.items.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusDonutData.items}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={76}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {statusDonutData.items.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '8px',
                      color: tooltipText,
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown, name: unknown) => {
                      const num = Number(value) || 0;
                      const pct =
                        statusDonutData.total > 0
                          ? Math.round((num / statusDonutData.total) * 100)
                          : 0;
                      return [`${num.toLocaleString()} (${pct}%)`, String(name)];
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                No entries recorded.
              </div>
            )}
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            {(['Present', 'Late', 'Absent'] as const).map((label) => {
              const item = statusDonutData.items.find((d) => d.name === label);
              const count = item?.value ?? 0;
              const pct =
                statusDonutData.total > 0
                  ? Math.round((count / statusDonutData.total) * 100)
                  : 0;
              return (
                <div key={label} className="text-center">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <span
                      className="h-2 w-2 rounded-xs"
                      style={{ backgroundColor: STATUS_COLORS[label] }}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </div>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {pct}%
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Row: Class-wise BarChart + Needs Attention List */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Class-wise Attendance
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            30-day average attendance percentage by section
          </p>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStrokeColor} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: axisTickColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val) => `${val}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '8px',
                    color: tooltipText,
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [`${value}%`, 'Attendance']}
                />
                <Bar dataKey="rate" fill="#0f766e" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Needs Attention
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Highest-risk students prioritized by missing follow-ups and severity
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveRoute('trends')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300 whitespace-nowrap shrink-0"
            >
              <span>View all trends</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {needsAttention.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-slate-200 px-4 py-10 text-center dark:border-slate-800">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No students are currently flagged at risk
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                All students have 75%+ attendance and fewer than 3 consecutive absences.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {needsAttention.map((student) => (
                <div
                  key={student.id}
                  className="flex flex-col justify-between gap-3 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openStudentDrawer(student.id, 'followups')}
                        className="truncate text-sm font-semibold text-slate-900 hover:text-teal-700 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-slate-100 dark:hover:text-teal-400"
                      >
                        {student.name}
                      </button>
                      <AtRiskBadge reason={student.metrics.primaryReason} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{student.className}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{student.rollNumber}</span>
                      <span aria-hidden="true">·</span>
                      {student.totalFollowUpsCount === 0 ? (
                        <span className="font-medium text-rose-600 dark:text-rose-400">
                          No follow-up logged yet
                        </span>
                      ) : (
                        <span>
                          {student.openFollowUpsCount > 0
                            ? `${student.openFollowUpsCount} open follow-up`
                            : `${student.totalFollowUpsCount} resolved`}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openStudentDrawer(student.id, 'followups')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                  >
                    <span>
                      {student.totalFollowUpsCount === 0 ? 'Log follow-up' : 'Open log'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

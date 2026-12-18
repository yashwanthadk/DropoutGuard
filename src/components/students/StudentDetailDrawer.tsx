import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Home,
  MessageSquare,
  Phone,
  Plus,
  UserCheck,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DrawerTab, useAppData } from '../../hooks/useAppData';
import { FollowUpActionType, FollowUpStatus } from '../../types';
import {
  formatDayName,
  formatDisplayDate,
  formatShortDate,
  getTodayISO,
  isFutureDate,
} from '../../utils/date';
import { buildWeeklyBuckets, evaluateStudentRisk } from '../../utils/risk';
import { AtRiskBadge } from '../ui/AtRiskBadge';

const ACTION_TYPES: FollowUpActionType[] = [
  'Call Parent',
  'Counselling',
  'Home Visit',
];

export function StudentDetailDrawer() {
  const {
    selectedStudentId,
    drawerInitialTab,
    closeStudentDrawer,
    students,
    classes,
    attendance,
    followUps,
    theme,
    createFollowUp,
    updateFollowUpStatus,
  } = useAppData();

  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');

  // Follow-up form state
  const [fuDate, setFuDate] = useState<string>(getTodayISO());
  const [fuActionType, setFuActionType] = useState<FollowUpActionType>('Call Parent');
  const [fuStatus, setFuStatus] = useState<FollowUpStatus>('Open');
  const [fuNotes, setFuNotes] = useState<string>('');
  const [fuErrors, setFuErrors] = useState<{ date?: string; notes?: string }>({});

  useEffect(() => {
    setActiveTab(drawerInitialTab);
    setFuDate(getTodayISO());
    setFuActionType('Call Parent');
    setFuStatus('Open');
    setFuNotes('');
    setFuErrors({});
  }, [selectedStudentId, drawerInitialTab]);

  useEffect(() => {
    if (!selectedStudentId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeStudentDrawer();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [closeStudentDrawer, selectedStudentId]);

  const student = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [selectedStudentId, students]
  );

  const className = useMemo(() => {
    if (!student) return '';
    return classes.find((c) => c.id === student.classId)?.name ?? 'Unassigned';
  }, [classes, student]);

  const studentRecords = useMemo(() => {
    if (!student) return [];
    return attendance
      .filter((a) => a.studentId === student.id)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [attendance, student]);

  const metrics = useMemo(
    () => evaluateStudentRisk(studentRecords),
    [studentRecords]
  );

  const weeklyBuckets = useMemo(
    () => buildWeeklyBuckets(studentRecords, 6),
    [studentRecords]
  );

  const studentFollowUps = useMemo(() => {
    if (!student) return [];
    return followUps
      .filter((f) => f.studentId === student.id)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [followUps, student]);

  if (!selectedStudentId || !student) return null;

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { date?: string; notes?: string } = {};

    if (!fuDate) {
      errs.date = 'Date is required.';
    } else if (isFutureDate(fuDate)) {
      errs.date = 'Follow-up date cannot be in the future.';
    }

    if (!fuNotes.trim() || fuNotes.trim().length < 5) {
      errs.notes = 'Add brief intervention notes (at least 5 characters).';
    }

    setFuErrors(errs);
    if (Object.keys(errs).length > 0) return;

    createFollowUp({
      studentId: student.id,
      date: fuDate,
      actionType: fuActionType,
      notes: fuNotes,
      status: fuStatus,
    });

    setFuNotes('');
    setFuStatus('Open');
    setFuErrors({});
  };

  const axisTickColor = theme === 'dark' ? '#94a3b8' : '#64748b';
  const gridStrokeColor = theme === 'dark' ? '#1e293b' : '#f1f5f9';
  const tooltipBg = theme === 'dark' ? '#0f172a' : '#ffffff';
  const tooltipBorder = theme === 'dark' ? '#334155' : '#e2e8f0';
  const tooltipText = theme === 'dark' ? '#f8fafc' : '#0f172a';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-student-name"
    >
      <div className="fixed inset-0" onClick={closeStudentDrawer} aria-hidden="true" />

      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="drawer-student-name"
                className="truncate font-display text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                {student.name}
              </h2>
              {metrics.isAtRisk && (
                <AtRiskBadge reason={metrics.primaryReason} />
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{className}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">Roll {student.rollNumber}</span>
              <span aria-hidden="true">·</span>
              <span>Parent: {student.parentName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{student.parentPhone}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={closeStudentDrawer}
            aria-label="Close student details"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-teal-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 shrink-0"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Navigation Tabs */}
        <div className="border-b border-slate-200 px-5 sm:px-6 dark:border-slate-800">
          <div className="flex gap-6" role="tablist" aria-label="Student detail sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              onClick={() => setActiveTab('overview')}
              className={`border-b-2 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'overview'
                  ? 'border-teal-700 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Attendance Calendar &amp; Trends
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'followups'}
              onClick={() => setActiveTab('followups')}
              className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'followups'
                  ? 'border-teal-700 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <span>Follow-up Log</span>
              <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                ({studentFollowUps.length})
              </span>
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {activeTab === 'overview' ? (
            <div className="space-y-6">
              {/* Risk Alert Notice if flagged */}
              {metrics.isAtRisk && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/50 dark:bg-rose-950/30">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                          Flagged At Risk Automatically
                        </p>
                        <p className="mt-0.5 text-xs text-rose-700 dark:text-rose-300">
                          Triggers: {metrics.reasons.join(' · ')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('followups')}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-rose-700 whitespace-nowrap shrink-0"
                    >
                      Log Follow-up
                    </button>
                  </div>
                </div>
              )}

              {/* Numeric Summary Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Attendance</p>
                  <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {metrics.totalDays > 0 ? `${metrics.attendanceRate}%` : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">Present</p>
                  <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {metrics.presentDays}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <p className="text-xs text-amber-700 dark:text-amber-400">Late</p>
                  <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {metrics.lateDays}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <p className="text-xs text-red-700 dark:text-red-400">Absent</p>
                  <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {metrics.absentDays}
                  </p>
                </div>
              </div>

              {/* Weekly Attendance Trend Chart */}
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Weekly Attendance Rate
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Last {weeklyBuckets.length} recorded weeks (Present and Late count as attended)
                </p>

                {weeklyBuckets.length > 0 ? (
                  <div className="mt-3 h-44 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={weeklyBuckets}
                        margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={gridStrokeColor}
                          vertical={false}
                        />
                        <XAxis
                          dataKey="weekLabel"
                          tick={{ fill: axisTickColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fill: axisTickColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: tooltipBg,
                            borderColor: tooltipBorder,
                            borderRadius: '8px',
                            color: tooltipText,
                            fontSize: '12px',
                          }}
                          formatter={(val: unknown) => [`${val}%`, 'Weekly Rate']}
                        />
                        <Bar
                          dataKey="rate"
                          fill={metrics.isAtRisk ? '#e11d48' : '#0f766e'}
                          radius={[4, 4, 0, 0]}
                          maxBarSize={32}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                    No attendance records available yet.
                  </p>
                )}
              </div>

              {/* Attendance Heatmap Calendar Grid */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Attendance Calendar
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Chronological daily grid ({studentRecords.length} recorded days)
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" aria-hidden="true" />
                      Present
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
                      Late
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-xs bg-red-500" aria-hidden="true" />
                      Absent
                    </span>
                  </div>
                </div>

                {studentRecords.length === 0 ? (
                  <div className="mt-3 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    No daily attendance has been recorded for this student yet.
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6">
                    {studentRecords.map((rec) => {
                      const tileColor =
                        rec.status === 'Present'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : rec.status === 'Late'
                            ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200'
                            : 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200';

                      const code =
                        rec.status === 'Present' ? 'P' : rec.status === 'Late' ? 'L' : 'A';

                      return (
                        <div
                          key={rec.id}
                          title={`${formatDisplayDate(rec.date)}: ${rec.status}`}
                          className={`rounded-lg border p-2 text-center transition-transform hover:scale-[1.02] ${tileColor}`}
                        >
                          <p className="text-[10px] opacity-75">
                            {formatDayName(rec.date)}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] font-medium">
                            {formatShortDate(rec.date)}
                          </p>
                          <p className="mt-1 font-mono text-xs font-bold">{code}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Prominent notice if no follow-up exists yet */}
              {studentFollowUps.length === 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/30">
                  <div className="flex items-start gap-2.5">
                    <ClipboardList
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                        No follow-up logged yet
                      </p>
                      <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
                        {metrics.isAtRisk
                          ? `This student is currently flagged At Risk (${metrics.primaryReason}). Record a parent call, counselling session, or home visit below.`
                          : 'Use the form below to log any guardian outreach or counselling note for this student.'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Add Follow-up Form */}
              <form
                onSubmit={handleFollowUpSubmit}
                noValidate
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Log New Follow-up
                </h3>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="fu-date"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                    >
                      Date
                    </label>
                    <input
                      id="fu-date"
                      type="date"
                      max={getTodayISO()}
                      value={fuDate}
                      onChange={(e) => {
                        setFuDate(e.target.value);
                        if (fuErrors.date) setFuErrors((p) => ({ ...p, date: undefined }));
                      }}
                      className={`mt-1 block w-full rounded-lg border bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 dark:bg-slate-900 dark:text-slate-100 ${
                        fuErrors.date
                          ? 'border-red-400 focus:ring-red-500/30'
                          : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700'
                      }`}
                    />
                    {fuErrors.date && (
                      <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                        {fuErrors.date}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="fu-action"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                    >
                      Action type
                    </label>
                    <select
                      id="fu-action"
                      value={fuActionType}
                      onChange={(e) =>
                        setFuActionType(e.target.value as FollowUpActionType)
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {ACTION_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="fu-status"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                    >
                      Status
                    </label>
                    <select
                      id="fu-status"
                      value={fuStatus}
                      onChange={(e) =>
                        setFuStatus(e.target.value as FollowUpStatus)
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="Open">Open</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                </div>

                <div className="mt-3">
                  <label
                    htmlFor="fu-notes"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Intervention notes
                  </label>
                  <textarea
                    id="fu-notes"
                    rows={3}
                    value={fuNotes}
                    onChange={(e) => {
                      setFuNotes(e.target.value);
                      if (fuErrors.notes) setFuErrors((p) => ({ ...p, notes: undefined }));
                    }}
                    placeholder="Document conversation with guardian, reasons shared, and next steps..."
                    className={`mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-900 dark:text-slate-100 ${
                      fuErrors.notes
                        ? 'border-red-400 focus:ring-red-500/30'
                        : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700'
                    }`}
                  />
                  {fuErrors.notes && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {fuErrors.notes}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-700"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Follow-up</span>
                  </button>
                </div>
              </form>

              {/* Follow-up Timeline */}
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Follow-up History
                </h3>

                {studentFollowUps.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                    No interventions recorded for {student.name} yet.
                  </p>
                ) : (
                  <ol className="mt-4 space-y-4 border-l border-slate-200 pl-5 dark:border-slate-800">
                    {studentFollowUps.map((item) => {
                      const ActionIcon =
                        item.actionType === 'Call Parent'
                          ? Phone
                          : item.actionType === 'Home Visit'
                            ? Home
                            : MessageSquare;

                      const isResolved = item.status === 'Resolved';

                      return (
                        <li key={item.id} className="relative">
                          <span
                            className={`absolute -left-[27px] top-1 flex h-5 w-5 items-center justify-center rounded-full border ${
                              isResolved
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400'
                                : 'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-400'
                            }`}
                          >
                            <ActionIcon className="h-3 w-3" aria-hidden="true" />
                          </span>

                          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/80">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {item.actionType}
                                </span>
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono text-slate-500 dark:text-slate-400">
                                  <Calendar className="h-3 w-3" aria-hidden="true" />
                                  {formatDisplayDate(item.date)}
                                </span>
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                  ·
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 font-medium ${
                                    isResolved
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-amber-700 dark:text-amber-400'
                                  }`}
                                >
                                  {isResolved ? (
                                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                  ) : (
                                    <Clock className="h-3 w-3" aria-hidden="true" />
                                  )}
                                  {item.status}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  updateFollowUpStatus(
                                    item.id,
                                    isResolved ? 'Open' : 'Resolved'
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                  isResolved
                                    ? 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950'
                                }`}
                              >
                                <UserCheck className="h-3 w-3" aria-hidden="true" />
                                <span>
                                  {isResolved ? 'Reopen' : 'Mark Resolved'}
                                </span>
                              </button>
                            </div>

                            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                              {item.notes}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

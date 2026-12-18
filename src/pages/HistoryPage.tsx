import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  History as HistoryIcon,
  MoreVertical,
  Trash2,
  X,
} from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { TableSkeleton } from '../components/ui/Skeleton';
import { useAppData } from '../hooks/useAppData';
import { useDeleteAttendance } from '../hooks/useDeleteAttendance';
import { historyService } from '../services/historyService';
import { DateRangePreset, HistoryDaySummary } from '../types';
import {
  formatDayName,
  formatDisplayDate,
  formatSavedTimestamp,
  getDateRangeCutoff,
} from '../utils/date';

const DATE_RANGE_OPTIONS: { id: DateRangePreset; label: string }[] = [
  { id: '7d', label: 'Last 7 days' },
  { id: '14d', label: 'Last 14 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'all', label: 'All recorded' },
];

type HistorySortOption = 'date-desc' | 'date-asc' | 'rate-asc' | 'rate-desc';

const PAGE_SIZE = 15;

export function HistoryPage() {
  const {
    isLoading,
    theme,
    classes,
    students,
    attendance,
    openSavedAttendanceView,
    setActiveRoute,
  } = useAppData();

  const {
    ownedClassIds,
    canDeleteClass,
    deleteSingleDay,
    deleteBulkDays,
    clearClassHistory,
  } = useDeleteAttendance();

  const [classFilter, setClassFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRangePreset>('all');
  const [atRiskOnly, setAtRiskOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<HistorySortOption>('date-desc');
  const [page, setPage] = useState<number>(1);

  // Selection & delete states
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [rowToDelete, setRowToDelete] = useState<HistoryDaySummary | null>(null);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState<boolean>(false);

  // Header menu & Clear class history modal state
  const [headerMenuOpen, setHeaderMenuOpen] = useState<boolean>(false);
  const [clearClassModalOpen, setClearClassModalOpen] = useState<boolean>(false);
  const [clearTargetClassId, setClearTargetClassId] = useState<string>('');
  const [clearConfirmInput, setClearConfirmInput] = useState<string>('');
  const headerMenuRef = useRef<HTMLDivElement>(null);

  const allHistory = useMemo(
    () => historyService.getGroupedHistory(attendance, students, classes),
    [attendance, classes, students]
  );

  // Prune stale selected keys whenever history updates (e.g. after delete)
  useEffect(() => {
    const validKeys = new Set(allHistory.map((h) => h.key));
    setSelectedKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const k of prev) {
        if (validKeys.has(k)) next.add(k);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [allHistory]);

  // Close header menu on outside click or Escape
  useEffect(() => {
    if (!headerMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (
        headerMenuRef.current &&
        !headerMenuRef.current.contains(e.target as Node)
      ) {
        setHeaderMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHeaderMenuOpen(false);
    };
    window.addEventListener('mousedown', handleClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [headerMenuOpen]);

  const classSparklines = useMemo(
    () => historyService.getClassSparklines(allHistory, classes, 30),
    [allHistory, classes]
  );

  const filteredHistory = useMemo(() => {
    const latestDate = allHistory[0]?.date ?? '';
    const cutoff = latestDate ? getDateRangeCutoff(dateRange, latestDate) : null;

    return allHistory
      .filter((item) => {
        if (classFilter !== 'all' && item.classId !== classFilter) return false;
        if (cutoff && item.date < cutoff) return false;
        if (atRiskOnly && !item.hasAtRiskStudent) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date-asc') {
          return (
            a.date.localeCompare(b.date) || a.className.localeCompare(b.className)
          );
        }
        if (sortBy === 'rate-asc') {
          return (
            a.attendanceRate - b.attendanceRate || b.date.localeCompare(a.date)
          );
        }
        if (sortBy === 'rate-desc') {
          return (
            b.attendanceRate - a.attendanceRate || b.date.localeCompare(a.date)
          );
        }
        return (
          b.date.localeCompare(a.date) || a.className.localeCompare(b.className)
        );
      });
  }, [allHistory, atRiskOnly, classFilter, dateRange, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [classFilter, dateRange, atRiskOnly, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredHistory.slice(start, start + PAGE_SIZE);
  }, [filteredHistory, safePage]);

  const groupedByMonth = useMemo(() => {
    const groups: {
      monthKey: string;
      monthLabel: string;
      items: HistoryDaySummary[];
    }[] = [];
    const map = new Map<
      string,
      { monthKey: string; monthLabel: string; items: HistoryDaySummary[] }
    >();

    for (const row of pagedRows) {
      let group = map.get(row.monthKey);
      if (!group) {
        group = {
          monthKey: row.monthKey,
          monthLabel: row.monthLabel,
          items: [],
        };
        map.set(row.monthKey, group);
        groups.push(group);
      }
      group.items.push(row);
    }

    return groups;
  }, [pagedRows]);

  // Selectable rows on the current page (owned by current teacher)
  const selectablePageRows = useMemo(
    () => pagedRows.filter((r) => canDeleteClass(r.classId)),
    [canDeleteClass, pagedRows]
  );

  const allPageSelected =
    selectablePageRows.length > 0 &&
    selectablePageRows.every((r) => selectedKeys.has(r.key));
  const somePageSelected =
    selectablePageRows.some((r) => selectedKeys.has(r.key)) && !allPageSelected;

  const selectedSummaries = useMemo(
    () => allHistory.filter((r) => selectedKeys.has(r.key)),
    [allHistory, selectedKeys]
  );

  const totalSelectedRecords = useMemo(
    () => selectedSummaries.reduce((sum, s) => sum + s.totalCount, 0),
    [selectedSummaries]
  );

  // Owned classes with record counts for Clear Class History modal
  const ownedClassesWithCounts = useMemo(() => {
    return classes
      .filter((c) => ownedClassIds.has(c.id))
      .map((c) => {
        const classDays = allHistory.filter((h) => h.classId === c.id);
        const recordCount = classDays.reduce((sum, d) => sum + d.totalCount, 0);
        return {
          ...c,
          dayCount: classDays.length,
          recordCount,
        };
      });
  }, [allHistory, classes, ownedClassIds]);

  const activeClearClass = useMemo(
    () =>
      ownedClassesWithCounts.find((c) => c.id === clearTargetClassId) ??
      ownedClassesWithCounts[0] ??
      null,
    [clearTargetClassId, ownedClassesWithCounts]
  );

  const openClearClassModal = () => {
    setHeaderMenuOpen(false);
    const preferred =
      classFilter !== 'all' &&
      ownedClassesWithCounts.some((c) => c.id === classFilter)
        ? classFilter
        : ownedClassesWithCounts.find((c) => c.recordCount > 0)?.id ??
          ownedClassesWithCounts[0]?.id ??
          '';
    setClearTargetClassId(preferred);
    setClearConfirmInput('');
    setClearClassModalOpen(true);
  };

  const toggleRowSelection = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelectAllOnPage = () => {
    if (selectablePageRows.length === 0) return;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const row of selectablePageRows) {
          next.delete(row.key);
        }
      } else {
        for (const row of selectablePageRows) {
          next.add(row.key);
        }
      }
      return next;
    });
  };

  if (isLoading) {
    return <TableSkeleton rows={8} />;
  }

  if (allHistory.length === 0) {
    return (
      <EmptyState
        icon={<HistoryIcon className="h-5 w-5" />}
        title="No history to delete"
        description="There are no saved attendance days in your history yet. Once you record daily attendance for a class, each saved day will appear here grouped by month."
        action={{
          label: 'Mark Daily Attendance',
          onClick: () => setActiveRoute('attendance'),
        }}
      />
    );
  }

  const tooltipBg = theme === 'dark' ? '#0f172a' : '#ffffff';
  const tooltipBorder = theme === 'dark' ? '#334155' : '#e2e8f0';
  const tooltipText = theme === 'dark' ? '#f8fafc' : '#0f172a';

  const startItem = (safePage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(safePage * PAGE_SIZE, filteredHistory.length);

  const canConfirmClearClass =
    Boolean(activeClearClass) &&
    activeClearClass.recordCount > 0 &&
    clearConfirmInput.trim() === activeClearClass.name;

  return (
    <div className="space-y-5">
      {/* Daily Attendance Rate Sparklines per Class */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {classSparklines.map((series) => {
          const isSelected = classFilter === series.classId;
          return (
            <button
              key={series.classId}
              type="button"
              onClick={() =>
                setClassFilter((prev) =>
                  prev === series.classId ? 'all' : series.classId
                )
              }
              aria-pressed={isSelected}
              className={`flex flex-col rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-teal-600 ${
                isSelected
                  ? 'border-teal-600 bg-teal-50/40 dark:border-teal-500 dark:bg-teal-950/30'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex w-full items-baseline justify-between gap-2">
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {series.className}
                </span>
                <span className="font-mono text-sm font-bold text-teal-700 tabular-nums dark:text-teal-400">
                  {series.averageRate}% avg
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {series.totalDays} saved {series.totalDays === 1 ? 'day' : 'days'}
                {series.latestRate !== null && ` · Latest ${series.latestRate}%`}
              </p>

              <div className="mt-3 h-14 w-full">
                {series.points.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={series.points}>
                      <YAxis domain={[50, 100]} hide />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: tooltipBg,
                          borderColor: tooltipBorder,
                          borderRadius: '6px',
                          color: tooltipText,
                          fontSize: '11px',
                          padding: '4px 8px',
                        }}
                        formatter={(val: unknown) => [`${val}%`, 'Rate']}
                        labelFormatter={(label) => formatDisplayDate(String(label))}
                      />
                      <Line
                        type="monotone"
                        dataKey="rate"
                        stroke={series.averageRate < 75 ? '#e11d48' : '#0f766e'}
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center text-xs text-slate-400">
                    No saved days
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters, Sort & Header Actions Menu */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 xl:flex-row xl:items-center xl:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter history by class"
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

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as HistorySortOption)}
              aria-label="Sort attendance history"
              className="bg-transparent text-sm text-slate-700 focus:outline-none dark:text-slate-200"
            >
              <option value="date-desc">Date (Newest first)</option>
              <option value="date-asc">Date (Oldest first)</option>
              <option value="rate-asc">Attendance Rate (Lowest first)</option>
              <option value="rate-desc">Attendance Rate (Highest first)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 xl:justify-end">
          {/* Date Range Segmented Control */}
          <div
            role="group"
            aria-label="History date range"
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

          {/* History Header Actions Menu */}
          <div className="relative" ref={headerMenuRef}>
            <button
              type="button"
              onClick={() => setHeaderMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={headerMenuOpen}
              aria-label="History options menu"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Manage</span>
            </button>

            {headerMenuOpen && (
              <div
                role="menu"
                aria-label="History management actions"
                className="absolute right-0 z-30 mt-1.5 w-56 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={openClearClassModal}
                  disabled={ownedClassesWithCounts.length === 0}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Clear class history</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
        <span>
          {filteredHistory.length > 0 ? (
            <>
              Showing{' '}
              <strong className="font-mono text-slate-700 dark:text-slate-200">
                {startItem}–{endItem}
              </strong>{' '}
              of{' '}
              <strong className="font-mono text-slate-700 dark:text-slate-200">
                {filteredHistory.length}
              </strong>{' '}
              saved class-days
            </>
          ) : (
            '0 matching class-days'
          )}
        </span>
        {(classFilter !== 'all' || dateRange !== 'all' || atRiskOnly) && (
          <button
            type="button"
            onClick={() => {
              setClassFilter('all');
              setDateRange('all');
              setAtRiskOnly(false);
            }}
            className="font-medium text-teal-700 hover:underline dark:text-teal-400"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Sticky Bulk Action Bar when rows are selected */}
      {selectedSummaries.length > 0 && (
        <div
          role="region"
          aria-label="Bulk selection actions"
          className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/95 px-4 py-3 shadow-sm backdrop-blur-xs dark:border-rose-900/60 dark:bg-rose-950/90"
        >
          <div className="flex items-center gap-3 text-sm">
            <span className="font-semibold text-rose-900 dark:text-rose-100">
              {selectedSummaries.length}{' '}
              {selectedSummaries.length === 1 ? 'day' : 'days'} selected
            </span>
            <span className="text-xs text-rose-700 dark:text-rose-300">
              ({totalSelectedRecords} saved{' '}
              {totalSelectedRecords === 1 ? 'record' : 'records'})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedKeys(new Set())}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-rose-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear selection</span>
            </button>
            <button
              type="button"
              onClick={() => setBulkConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete selected</span>
            </button>
          </div>
        </div>
      )}

      {/* History Table Grouped by Month */}
      {filteredHistory.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" />}
          title="No matching attendance days"
          description="No saved attendance records match your active class, date range, or At Risk filter."
          action={{
            label: 'Clear filters',
            onClick: () => {
              setClassFilter('all');
              setDateRange('all');
              setAtRiskOnly(false);
            },
          }}
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <th className="w-11 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={allPageSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = somePageSelected;
                        }}
                        onChange={toggleSelectAllOnPage}
                        disabled={selectablePageRows.length === 0}
                        aria-label="Select all on this page"
                        title="Select all on this page"
                        className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-950"
                      />
                    </th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Class</th>
                    <th className="px-4 py-3">Present / Absent / Late</th>
                    <th className="px-4 py-3 text-right">Rate</th>
                    <th className="px-4 py-3">Last Saved</th>
                    <th className="w-14 px-4 py-3 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {groupedByMonth.map((group) => (
                    <MonthGroupRows
                      key={group.monthKey}
                      monthLabel={group.monthLabel}
                      items={group.items}
                      selectedKeys={selectedKeys}
                      canDeleteClass={canDeleteClass}
                      onToggleSelect={toggleRowSelection}
                      onOpenRow={(row) =>
                        openSavedAttendanceView(row.classId, row.date, 'history')
                      }
                      onRequestDelete={(row) => setRowToDelete(row)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Page <strong className="font-mono">{safePage}</strong> of{' '}
                <strong className="font-mono">{totalPages}</strong>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Per-Row Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(rowToDelete)}
        title="Delete saved attendance?"
        description={
          rowToDelete
            ? `Delete attendance for ${rowToDelete.className} on ${formatDisplayDate(
                rowToDelete.date
              )}? This removes ${rowToDelete.totalCount} saved ${
                rowToDelete.totalCount === 1 ? 'record' : 'records'
              } and cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        tone="danger"
        onCancel={() => setRowToDelete(null)}
        onConfirm={() => {
          if (rowToDelete) {
            deleteSingleDay(rowToDelete);
            setRowToDelete(null);
          }
        }}
      />

      {/* Bulk Delete Confirmation */}
      <ConfirmDialog
        open={bulkConfirmOpen}
        title="Delete selected attendance days?"
        description={`Delete attendance for ${selectedSummaries.length} selected ${
          selectedSummaries.length === 1 ? 'day' : 'days'
        }? This removes ${totalSelectedRecords} saved ${
          totalSelectedRecords === 1 ? 'record' : 'records'
        } and cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        tone="danger"
        onCancel={() => setBulkConfirmOpen(false)}
        onConfirm={() => {
          const ok = deleteBulkDays(selectedSummaries);
          if (ok) {
            setSelectedKeys(new Set());
          }
          setBulkConfirmOpen(false);
        }}
      />

      {/* Clear Class History Confirmation with Typed Class Name */}
      <ConfirmDialog
        open={clearClassModalOpen}
        title="Clear class attendance history"
        description={
          activeClearClass
            ? `This permanently deletes all ${activeClearClass.dayCount} saved days (${activeClearClass.recordCount} attendance records) for ${activeClearClass.name}. Students and follow-up logs are not affected.`
            : 'Select a class to clear its saved attendance history.'
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        tone="danger"
        confirmDisabled={!canConfirmClearClass}
        onCancel={() => {
          setClearClassModalOpen(false);
          setClearConfirmInput('');
        }}
        onConfirm={() => {
          if (activeClearClass && canConfirmClearClass) {
            const ok = clearClassHistory(activeClearClass.id);
            if (ok) {
              setClearClassModalOpen(false);
              setClearConfirmInput('');
            }
          }
        }}
      >
        {ownedClassesWithCounts.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
            You do not own any classes with saved attendance history.
          </p>
        ) : (
          <div className="space-y-3">
            <div>
              <label
                htmlFor="clear-class-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Class to clear
              </label>
              <select
                id="clear-class-select"
                value={activeClearClass?.id ?? ''}
                onChange={(e) => {
                  setClearTargetClassId(e.target.value);
                  setClearConfirmInput('');
                }}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {ownedClassesWithCounts.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({cls.dayCount} days · {cls.recordCount} records)
                  </option>
                ))}
              </select>
            </div>

            {activeClearClass && activeClearClass.recordCount === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                No history to delete for {activeClearClass.name}.
              </p>
            ) : (
              activeClearClass && (
                <div>
                  <label
                    htmlFor="clear-class-confirm-input"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Type{' '}
                    <span className="font-mono font-semibold text-rose-700 dark:text-rose-400">
                      {activeClearClass.name}
                    </span>{' '}
                    to confirm
                  </label>
                  <input
                    id="clear-class-confirm-input"
                    type="text"
                    value={clearConfirmInput}
                    onChange={(e) => setClearConfirmInput(e.target.value)}
                    placeholder={activeClearClass.name}
                    autoComplete="off"
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              )
            )}
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}

interface MonthGroupRowsProps {
  monthLabel: string;
  items: HistoryDaySummary[];
  selectedKeys: Set<string>;
  canDeleteClass: (classId: string) => boolean;
  onToggleSelect: (key: string) => void;
  onOpenRow: (row: HistoryDaySummary) => void;
  onRequestDelete: (row: HistoryDaySummary) => void;
}

function MonthGroupRows({
  monthLabel,
  items,
  selectedKeys,
  canDeleteClass,
  onToggleSelect,
  onOpenRow,
  onRequestDelete,
}: MonthGroupRowsProps) {
  return (
    <>
      <tr className="bg-slate-50/80 dark:bg-slate-800/30">
        <th
          colSpan={7}
          scope="colgroup"
          className="px-4 py-2 text-left font-display text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-200"
        >
          <div className="flex items-center justify-between">
            <span>{monthLabel}</span>
            <span className="font-mono font-normal text-slate-500 tabular-nums dark:text-slate-400">
              {items.length} {items.length === 1 ? 'record' : 'records'}
            </span>
          </div>
        </th>
      </tr>

      {items.map((row) => {
        const isOwned = canDeleteClass(row.classId);
        const isSelected = selectedKeys.has(row.key);

        return (
          <tr
            key={row.key}
            onClick={() => onOpenRow(row)}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenRow(row);
              }
            }}
            className={`cursor-pointer transition-colors focus-visible:bg-teal-50/50 focus-visible:outline-none dark:focus-visible:bg-teal-950/30 ${
              isSelected
                ? 'bg-rose-50/40 hover:bg-rose-50/70 dark:bg-rose-950/20 dark:hover:bg-rose-950/30'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <td
              className="px-4 py-3 whitespace-nowrap"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSelect(row.key)}
                disabled={!isOwned}
                aria-label={`Select attendance for ${row.className} on ${formatDisplayDate(
                  row.date
                )}`}
                title={
                  isOwned
                    ? `Select ${row.className} (${formatDisplayDate(row.date)})`
                    : 'Only the class owner can delete these records'
                }
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-950"
              />
            </td>
            <td className="px-4 py-3 whitespace-nowrap">
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {formatDisplayDate(row.date)}
              </span>
              <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                · {formatDayName(row.date)}
              </span>
            </td>
            <td className="px-4 py-3 whitespace-nowrap">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {row.className}
                </span>
                {row.hasAtRiskStudent && (
                  <span
                    className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                    title={`${row.atRiskStudentCount} flagged student(s) in class`}
                  >
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    <span>{row.atRiskStudentCount} at risk</span>
                  </span>
                )}
              </div>
            </td>
            <td className="px-4 py-3 whitespace-nowrap font-mono text-xs tabular-nums">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {row.presentCount} P
              </span>
              <span className="mx-1.5 text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-red-700 dark:text-red-400">
                {row.absentCount} A
              </span>
              <span className="mx-1.5 text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                {row.lateCount} L
              </span>
            </td>
            <td className="px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap">
              <span
                className={
                  row.attendanceRate < 75
                    ? 'text-rose-600 dark:text-rose-400'
                    : row.attendanceRate < 85
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                }
              >
                {row.attendanceRate}%
              </span>
            </td>
            <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
              {formatSavedTimestamp(row.lastSavedAt)}
            </td>
            <td
              className="px-4 py-3 text-right whitespace-nowrap"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => onRequestDelete(row)}
                disabled={!isOwned}
                aria-label={`Delete attendance for ${row.className} on ${formatDisplayDate(
                  row.date
                )}`}
                title={
                  isOwned
                    ? `Delete attendance for ${row.className} on ${formatDisplayDate(
                        row.date
                      )}`
                    : 'Only the class owner can delete these records'
                }
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-rose-600 dark:text-slate-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </td>
          </tr>
        );
      })}
    </>
  );
}

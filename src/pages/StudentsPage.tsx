import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Edit2,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { StudentFormModal } from '../components/students/StudentFormModal';
import { AtRiskBadge } from '../components/ui/AtRiskBadge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { TableSkeleton } from '../components/ui/Skeleton';
import { useAppData } from '../hooks/useAppData';
import { Student } from '../types';

export function StudentsPage() {
  const {
    isLoading,
    classes,
    students,
    deleteStudent,
    openStudentDrawer,
    getStudentsWithMetrics,
  } = useAppData();

  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [atRiskOnly, setAtRiskOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'roll' | 'name'>('roll');

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  const enrichedStudents = useMemo(
    () => getStudentsWithMetrics('30d'),
    [getStudentsWithMetrics]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return enrichedStudents
      .filter((s) => {
        if (classFilter !== 'all' && s.classId !== classFilter) return false;
        if (atRiskOnly && !s.metrics.isAtRisk) return false;
        if (q) {
          const matchesName = s.name.toLowerCase().includes(q);
          const matchesRoll = s.rollNumber.toLowerCase().includes(q);
          const matchesParent = s.parentName.toLowerCase().includes(q);
          if (!matchesName && !matchesRoll && !matchesParent) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') {
          return a.name.localeCompare(b.name);
        }
        return a.rollNumber.localeCompare(b.rollNumber, undefined, {
          numeric: true,
        });
      });
  }, [atRiskOnly, classFilter, enrichedStudents, searchQuery, sortBy]);

  const handleOpenAdd = () => {
    setEditingStudent(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (student: Student) => {
    setEditingStudent(student);
    setFormOpen(true);
  };

  if (isLoading) {
    return <TableSkeleton rows={8} />;
  }

  return (
    <div className="space-y-5">
      {/* Filter & Action Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, roll no., or parent..."
              aria-label="Search students"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by class"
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

          <button
            type="button"
            onClick={() => setSortBy((prev) => (prev === 'roll' ? 'name' : 'roll'))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Sort: {sortBy === 'roll' ? 'Roll No.' : 'Name'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Student</span>
        </button>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Showing <strong className="font-mono text-slate-700 dark:text-slate-200">{filteredStudents.length}</strong> of{' '}
          <strong className="font-mono text-slate-700 dark:text-slate-200">{students.length}</strong> students
        </span>
        {(searchQuery || classFilter !== 'all' || atRiskOnly) && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setClassFilter('all');
              setAtRiskOnly(false);
            }}
            className="font-medium text-teal-700 hover:underline dark:text-teal-400"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Student Roster Table */}
      {filteredStudents.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title={students.length === 0 ? 'No students yet' : 'No matching students'}
          description={
            students.length === 0
              ? 'Get started by enrolling your first student.'
              : 'Try adjusting your search query, class filter, or At Risk filter.'
          }
          action={
            students.length === 0
              ? { label: 'Add Student', onClick: handleOpenAdd }
              : {
                  label: 'Reset filters',
                  onClick: () => {
                    setSearchQuery('');
                    setClassFilter('all');
                    setAtRiskOnly(false);
                  },
                }
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-4 py-3">Roll No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Parent Contact</th>
                  <th className="px-4 py-3 text-right">30d Rate</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredStudents.map((student) => (
                  <tr
                    key={student.id}
                    onClick={() => openStudentDrawer(student.id, 'overview')}
                    className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap dark:text-slate-300">
                      {student.rollNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap dark:text-slate-100">
                      {student.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {student.className}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-slate-800 dark:text-slate-200">
                        {student.parentName}
                      </span>
                      <span className="mx-1.5 text-slate-300 dark:text-slate-700" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {student.parentPhone}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                      <span
                        className={
                          student.metrics.attendanceRate < 75
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-800 dark:text-slate-200'
                        }
                      >
                        {student.metrics.totalDays > 0
                          ? `${student.metrics.attendanceRate}%`
                          : '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {student.metrics.isAtRisk ? (
                        <AtRiskBadge reason={student.metrics.primaryReason} />
                      ) : (
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          On Track
                        </span>
                      )}
                    </td>
                    <td
                      className="px-4 py-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openStudentDrawer(student.id, 'followups')}
                          className="rounded-md px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/50"
                        >
                          Follow-ups ({student.totalFollowUpsCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(student)}
                          aria-label={`Edit ${student.name}`}
                          title="Edit student"
                          className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        >
                          <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingStudent(student)}
                          aria-label={`Delete ${student.name}`}
                          title="Delete student"
                          className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <StudentFormModal
        open={formOpen}
        editingStudent={editingStudent}
        onClose={() => setFormOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deletingStudent)}
        title="Delete student record?"
        description={
          deletingStudent
            ? `This will permanently remove ${deletingStudent.name} (${deletingStudent.rollNumber}) along with all their attendance history and follow-up logs.`
            : ''
        }
        confirmLabel="Delete student"
        tone="danger"
        onCancel={() => setDeletingStudent(null)}
        onConfirm={() => {
          if (deletingStudent) {
            deleteStudent(deletingStudent.id);
            setDeletingStudent(null);
          }
        }}
      />
    </div>
  );
}

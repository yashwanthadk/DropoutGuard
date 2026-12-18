import { useCallback, useMemo } from 'react';
import {
  attendanceService,
  DeleteAttendanceTarget,
} from '../services/attendanceService';
import { supabaseSyncService } from '../services/supabaseSyncService';
import { AttendanceRecord, HistoryDaySummary } from '../types';
import { formatShortDate } from '../utils/date';
import { useAppData } from './useAppData';

export function useDeleteAttendance() {
  const {
    currentTeacher,
    classes,
    students,
    syncAttendanceRecords,
    addToast,
  } = useAppData();

  const ownedClassIds = useMemo(() => {
    if (!currentTeacher) return new Set<string>();
    return new Set(
      classes
        .filter((c) => c.teacherId === currentTeacher.id)
        .map((c) => c.id)
    );
  }, [classes, currentTeacher]);

  const canDeleteClass = useCallback(
    (classId: string) => ownedClassIds.has(classId),
    [ownedClassIds]
  );

  const studentIdsByClass = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const s of students) {
      const set = map.get(s.classId) || new Set<string>();
      set.add(s.id);
      map.set(s.classId, set);
    }
    return map;
  }, [students]);

  const undoDelete = useCallback(
    (deletedSnapshot: AttendanceRecord[]) => {
      try {
        const restored = attendanceService.restoreRecords(deletedSnapshot);
        syncAttendanceRecords(restored);
        void supabaseSyncService
          .upsertAttendanceBatch(deletedSnapshot, classes, students)
          .then((syncRes) => {
            if (!syncRes.success && syncRes.errorCode !== 'not_configured') {
              addToast({
                type: 'error',
                title: 'Restored locally — Supabase sync failed',
                description: syncRes.errorMessage,
              });
            }
          });
        addToast({
          type: 'success',
          title: 'Attendance restored',
          description: `Restored ${deletedSnapshot.length} saved ${
            deletedSnapshot.length === 1 ? 'record' : 'records'
          }.`,
        });
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Undo failed',
          description:
            err instanceof Error
              ? err.message
              : 'Could not restore records to browser storage.',
        });
      }
    },
    [addToast, classes, students, syncAttendanceRecords]
  );

  const deleteSingleDay = useCallback(
    (summary: HistoryDaySummary): boolean => {
      if (!currentTeacher || !ownedClassIds.has(summary.classId)) {
        addToast({
          type: 'error',
          title: 'Permission denied',
          description: `You can only delete attendance for classes you own (${summary.className} belongs to another teacher).`,
        });
        return false;
      }

      const classStudentIds =
        studentIdsByClass.get(summary.classId) || new Set<string>();
      if (classStudentIds.size === 0) return false;

      try {
        const targets: DeleteAttendanceTarget[] = [
          { date: summary.date, studentIds: classStudentIds },
        ];
        const { nextRecords, deletedRecords } = attendanceService.deleteByTargets(targets);

        if (deletedRecords.length === 0) {
          addToast({
            type: 'info',
            title: 'Nothing deleted',
            description: 'No matching attendance records were found.',
          });
          return false;
        }

        syncAttendanceRecords(nextRecords);
        void supabaseSyncService.deleteAttendanceByTargets(targets).then((syncRes) => {
          if (!syncRes.success && syncRes.errorCode !== 'not_configured') {
            addToast({
              type: 'error',
              title: 'Deleted locally — Supabase sync failed',
              description: syncRes.errorMessage,
            });
          }
        });
        addToast({
          type: 'info',
          note: 'Recently deleted',
          title: `Attendance for ${summary.className} on ${formatShortDate(summary.date)} deleted.`,
          description: `${deletedRecords.length} ${
            deletedRecords.length === 1 ? 'record' : 'records'
          } removed.`,
          durationMs: 5000,
          action: {
            label: 'Undo',
            onClick: () => undoDelete(deletedRecords),
          },
        });
        return true;
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Delete failed',
          description:
            err instanceof Error
              ? err.message
              : 'Failed to update attendance in browser storage.',
        });
        return false;
      }
    },
    [
      addToast,
      currentTeacher,
      ownedClassIds,
      studentIdsByClass,
      syncAttendanceRecords,
      undoDelete,
    ]
  );

  const deleteBulkDays = useCallback(
    (summaries: HistoryDaySummary[]): boolean => {
      if (summaries.length === 0) return false;

      const unauthorized = summaries.filter(
        (s) => !ownedClassIds.has(s.classId)
      );
      if (!currentTeacher || unauthorized.length > 0) {
        addToast({
          type: 'error',
          title: 'Permission denied',
          description:
            'Your selection includes classes you do not own. Only owned class history can be deleted.',
        });
        return false;
      }

      const targets: DeleteAttendanceTarget[] = summaries.map((s) => ({
        date: s.date,
        studentIds: studentIdsByClass.get(s.classId) || new Set<string>(),
      }));

      try {
        const { nextRecords, deletedRecords } =
          attendanceService.deleteByTargets(targets);

        if (deletedRecords.length === 0) {
          addToast({
            type: 'info',
            title: 'Nothing deleted',
            description: 'No matching attendance records were found.',
          });
          return false;
        }

        syncAttendanceRecords(nextRecords);
        void supabaseSyncService.deleteAttendanceByTargets(targets).then((syncRes) => {
          if (!syncRes.success && syncRes.errorCode !== 'not_configured') {
            addToast({
              type: 'error',
              title: 'Deleted locally — Supabase sync failed',
              description: syncRes.errorMessage,
            });
          }
        });
        addToast({
          type: 'info',
          note: 'Recently deleted',
          title: `Deleted ${summaries.length} ${
            summaries.length === 1 ? 'day' : 'days'
          } of attendance.`,
          description: `${deletedRecords.length} saved records removed.`,
          durationMs: 5000,
          action: {
            label: 'Undo',
            onClick: () => undoDelete(deletedRecords),
          },
        });
        return true;
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Bulk delete failed',
          description:
            err instanceof Error
              ? err.message
              : 'Failed to update attendance in browser storage.',
        });
        return false;
      }
    },
    [
      addToast,
      currentTeacher,
      ownedClassIds,
      studentIdsByClass,
      syncAttendanceRecords,
      undoDelete,
    ]
  );

  const clearClassHistory = useCallback(
    (classId: string): boolean => {
      const targetClass = classes.find((c) => c.id === classId);
      if (!targetClass) return false;

      if (!currentTeacher || targetClass.teacherId !== currentTeacher.id) {
        addToast({
          type: 'error',
          title: 'Permission denied',
          description: `Only the assigned teacher can clear history for ${targetClass.name}.`,
        });
        return false;
      }

      const classStudentIds =
        studentIdsByClass.get(classId) || new Set<string>();
      if (classStudentIds.size === 0) {
        addToast({
          type: 'info',
          title: 'No history to delete',
          description: `${targetClass.name} has no students or attendance records.`,
        });
        return false;
      }

      try {
        const { nextRecords, deletedRecords } =
          attendanceService.deleteForStudents(classStudentIds);

        if (deletedRecords.length === 0) {
          addToast({
            type: 'info',
            title: 'No history to delete',
            description: `${targetClass.name} has no saved attendance records.`,
          });
          return false;
        }

        syncAttendanceRecords(nextRecords);
        void supabaseSyncService
          .deleteAttendanceForStudents(classStudentIds)
          .then((syncRes) => {
            if (!syncRes.success && syncRes.errorCode !== 'not_configured') {
              addToast({
                type: 'error',
                title: 'Cleared locally — Supabase sync failed',
                description: syncRes.errorMessage,
              });
            }
          });
        addToast({
          type: 'info',
          note: 'Recently deleted',
          title: `Cleared all history for ${targetClass.name}.`,
          description: `${deletedRecords.length} saved records removed.`,
          durationMs: 5000,
          action: {
            label: 'Undo',
            onClick: () => undoDelete(deletedRecords),
          },
        });
        return true;
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Failed to clear class history',
          description:
            err instanceof Error
              ? err.message
              : 'Failed to update attendance in browser storage.',
        });
        return false;
      }
    },
    [
      addToast,
      classes,
      currentTeacher,
      studentIdsByClass,
      syncAttendanceRecords,
      undoDelete,
    ]
  );

  return {
    ownedClassIds,
    canDeleteClass,
    deleteSingleDay,
    deleteBulkDays,
    clearClassHistory,
  };
}

import {
  AttendanceRecord,
  AttendanceStatus,
  ClassSection,
  FollowUp,
  FollowUpActionType,
  FollowUpStatus,
  Student,
} from '../types';
import { DeleteAttendanceTarget } from './attendanceService';
import { supabase } from './supabaseClient';

export type SupabaseErrorCode =
  | 'not_configured'
  | 'missing_tables'
  | 'permission_denied'
  | 'unknown';

export interface SupabaseSyncResult<T = void> {
  success: boolean;
  data?: T;
  errorCode?: SupabaseErrorCode;
  errorMessage?: string;
}

export interface WorkspaceSnapshot {
  classes: ClassSection[];
  students: Student[];
  attendance: AttendanceRecord[];
  followUps: FollowUp[];
}

export type HydrateResult =
  | { status: 'not_configured' }
  | { status: 'missing_tables'; message: string }
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'ok'; data: WorkspaceSnapshot };

interface DbClassRow {
  id: string;
  name: string;
  teacher_id: string;
}

interface DbStudentRow {
  id: string;
  name: string;
  class_id: string;
  roll_number: string;
  parent_name: string;
  parent_phone: string;
}

interface DbAttendanceRow {
  id: string;
  student_id: string;
  date: string;
  status: AttendanceStatus;
  saved_at: string | null;
  saved_by: string | null;
}

interface DbFollowUpRow {
  id: string;
  student_id: string;
  date: string;
  action_type: FollowUpActionType;
  notes: string;
  status: FollowUpStatus;
  created_at: string;
}

function classifyError(error: unknown): {
  code: SupabaseErrorCode;
  message: string;
} {
  const errObj = error as { code?: string; message?: string } | null;
  const rawCode = errObj?.code ?? '';
  const rawMsg = errObj?.message ?? 'Unexpected Supabase error.';

  if (
    rawCode === 'PGRST205' ||
    rawCode === '42P01' ||
    rawMsg.includes('Could not find the table')
  ) {
    return {
      code: 'missing_tables',
      message:
        'Supabase tables are not created yet. Run supabase/schema.sql in your Supabase SQL Editor.',
    };
  }

  if (rawCode === '42501') {
    return {
      code: 'permission_denied',
      message:
        'Supabase permission denied. Ensure the RLS policies in supabase/schema.sql are applied.',
    };
  }

  return {
    code: 'unknown',
    message: rawMsg,
  };
}

function toDbClass(cls: ClassSection): DbClassRow {
  return {
    id: cls.id,
    name: cls.name,
    teacher_id: cls.teacherId,
  };
}

function fromDbClass(row: DbClassRow): ClassSection {
  return {
    id: row.id,
    name: row.name,
    teacherId: row.teacher_id,
  };
}

function toDbStudent(student: Student): DbStudentRow {
  return {
    id: student.id,
    name: student.name,
    class_id: student.classId,
    roll_number: student.rollNumber,
    parent_name: student.parentName,
    parent_phone: student.parentPhone,
  };
}

function fromDbStudent(row: DbStudentRow): Student {
  return {
    id: row.id,
    name: row.name,
    classId: row.class_id,
    rollNumber: row.roll_number,
    parentName: row.parent_name,
    parentPhone: row.parent_phone,
  };
}

function toDbAttendance(record: AttendanceRecord): DbAttendanceRow {
  return {
    id: record.id,
    student_id: record.studentId,
    date: record.date,
    status: record.status,
    saved_at: record.savedAt ?? new Date().toISOString(),
    saved_by: record.savedBy ?? null,
  };
}

function fromDbAttendance(row: DbAttendanceRow): AttendanceRecord {
  return {
    id: row.id,
    studentId: row.student_id,
    date: row.date,
    status: row.status,
    savedAt: row.saved_at ?? undefined,
    savedBy: row.saved_by ?? undefined,
  };
}

function toDbFollowUp(fu: FollowUp): DbFollowUpRow {
  return {
    id: fu.id,
    student_id: fu.studentId,
    date: fu.date,
    action_type: fu.actionType,
    notes: fu.notes,
    status: fu.status,
    created_at: fu.createdAt,
  };
}

function fromDbFollowUp(row: DbFollowUpRow): FollowUp {
  return {
    id: row.id,
    studentId: row.student_id,
    date: row.date,
    actionType: row.action_type,
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at,
  };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function fetchAllAttendanceRows(): Promise<DbAttendanceRow[]> {
  if (!supabase) return [];
  const PAGE_SIZE = 1000;
  const allRows: DbAttendanceRow[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('attendance_records')
      .select('*')
      .order('date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    const rows = (data as DbAttendanceRow[] | null) ?? [];
    allRows.push(...rows);
    if (rows.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return allRows;
}

export const supabaseSyncService = {
  async hydrateWorkspace(): Promise<HydrateResult> {
    if (!supabase) return { status: 'not_configured' };

    try {
      const [classesRes, studentsRes, followUpsRes] = await Promise.all([
        supabase.from('classes').select('*').order('name', { ascending: true }),
        supabase.from('students').select('*').order('roll_number', { ascending: true }),
        supabase
          .from('follow_ups')
          .select('*')
          .order('date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (classesRes.error) throw classesRes.error;
      if (studentsRes.error) throw studentsRes.error;
      if (followUpsRes.error) throw followUpsRes.error;

      const attendanceRows = await fetchAllAttendanceRows();

      const classes = ((classesRes.data as DbClassRow[] | null) ?? []).map(fromDbClass);
      const students = ((studentsRes.data as DbStudentRow[] | null) ?? []).map(fromDbStudent);
      const followUps = ((followUpsRes.data as DbFollowUpRow[] | null) ?? []).map(fromDbFollowUp);
      const attendance = attendanceRows.map(fromDbAttendance);

      if (classes.length === 0 && students.length === 0) {
        return { status: 'empty' };
      }

      return {
        status: 'ok',
        data: { classes, students, attendance, followUps },
      };
    } catch (error) {
      const classified = classifyError(error);
      if (classified.code === 'missing_tables') {
        return { status: 'missing_tables', message: classified.message };
      }
      return { status: 'error', message: classified.message };
    }
  },

  async pushFullWorkspace(snapshot: WorkspaceSnapshot): Promise<SupabaseSyncResult> {
    if (!supabase) {
      return { success: false, errorCode: 'not_configured', errorMessage: 'Supabase is not configured.' };
    }

    try {
      if (snapshot.classes.length > 0) {
        const { error } = await supabase
          .from('classes')
          .upsert(snapshot.classes.map(toDbClass), { onConflict: 'id' });
        if (error) throw error;
      }

      for (const batch of chunkArray(snapshot.students.map(toDbStudent), 500)) {
        const { error } = await supabase
          .from('students')
          .upsert(batch, { onConflict: 'id' });
        if (error) throw error;
      }

      for (const batch of chunkArray(snapshot.attendance.map(toDbAttendance), 500)) {
        const { error } = await supabase
          .from('attendance_records')
          .upsert(batch, { onConflict: 'student_id,date' });
        if (error) throw error;
      }

      for (const batch of chunkArray(snapshot.followUps.map(toDbFollowUp), 500)) {
        const { error } = await supabase
          .from('follow_ups')
          .upsert(batch, { onConflict: 'id' });
        if (error) throw error;
      }

      return { success: true };
    } catch (error) {
      const classified = classifyError(error);
      return {
        success: false,
        errorCode: classified.code,
        errorMessage: classified.message,
      };
    }
  },

  async replaceFullWorkspace(snapshot: WorkspaceSnapshot): Promise<SupabaseSyncResult> {
    if (!supabase) {
      return { success: false, errorCode: 'not_configured', errorMessage: 'Supabase is not configured.' };
    }

    try {
      const delAtt = await supabase.from('attendance_records').delete().neq('id', '');
      if (delAtt.error) throw delAtt.error;

      const delFu = await supabase.from('follow_ups').delete().neq('id', '');
      if (delFu.error) throw delFu.error;

      const delStu = await supabase.from('students').delete().neq('id', '');
      if (delStu.error) throw delStu.error;

      const delCls = await supabase.from('classes').delete().neq('id', '');
      if (delCls.error) throw delCls.error;

      return await this.pushFullWorkspace(snapshot);
    } catch (error) {
      const classified = classifyError(error);
      return {
        success: false,
        errorCode: classified.code,
        errorMessage: classified.message,
      };
    }
  },

  async upsertAttendanceBatch(
    records: AttendanceRecord[],
    allClasses: ClassSection[],
    allStudents: Student[]
  ): Promise<SupabaseSyncResult> {
    if (!supabase) {
      return { success: false, errorCode: 'not_configured', errorMessage: 'Supabase is not configured.' };
    }
    if (records.length === 0) return { success: true };

    try {
      const referencedStudentIds = new Set(records.map((r) => r.studentId));
      const referencedStudents = allStudents.filter((s) => referencedStudentIds.has(s.id));
      const referencedClassIds = new Set(referencedStudents.map((s) => s.classId));
      const referencedClasses = allClasses.filter((c) => referencedClassIds.has(c.id));

      if (referencedClasses.length > 0) {
        const { error: clsError } = await supabase
          .from('classes')
          .upsert(referencedClasses.map(toDbClass), { onConflict: 'id' });
        if (clsError) throw clsError;
      }

      if (referencedStudents.length > 0) {
        const { error: stuError } = await supabase
          .from('students')
          .upsert(referencedStudents.map(toDbStudent), { onConflict: 'id' });
        if (stuError) throw stuError;
      }

      for (const batch of chunkArray(records.map(toDbAttendance), 500)) {
        const { error } = await supabase
          .from('attendance_records')
          .upsert(batch, { onConflict: 'student_id,date' });
        if (error) throw error;
      }

      return { success: true };
    } catch (error) {
      const classified = classifyError(error);
      return {
        success: false,
        errorCode: classified.code,
        errorMessage: classified.message,
      };
    }
  },

  async deleteAttendanceByTargets(
    targets: DeleteAttendanceTarget[]
  ): Promise<SupabaseSyncResult> {
    if (!supabase) {
      return { success: false, errorCode: 'not_configured' };
    }
    if (targets.length === 0) return { success: true };

    try {
      for (const target of targets) {
        const ids = Array.from(target.studentIds);
        if (ids.length === 0) continue;
        const { error } = await supabase
          .from('attendance_records')
          .delete()
          .eq('date', target.date)
          .in('student_id', ids);
        if (error) throw error;
      }
      return { success: true };
    } catch (error) {
      const classified = classifyError(error);
      return {
        success: false,
        errorCode: classified.code,
        errorMessage: classified.message,
      };
    }
  },

  async deleteAttendanceForStudents(
    studentIds: Set<string>
  ): Promise<SupabaseSyncResult> {
    if (!supabase) {
      return { success: false, errorCode: 'not_configured' };
    }
    const ids = Array.from(studentIds);
    if (ids.length === 0) return { success: true };

    try {
      const { error } = await supabase
        .from('attendance_records')
        .delete()
        .in('student_id', ids);
      if (error) throw error;
      return { success: true };
    } catch (error) {
      const classified = classifyError(error);
      return {
        success: false,
        errorCode: classified.code,
        errorMessage: classified.message,
      };
    }
  },

  async upsertStudent(
    student: Student,
    allClasses: ClassSection[]
  ): Promise<SupabaseSyncResult> {
    if (!supabase) {
      return { success: false, errorCode: 'not_configured' };
    }

    try {
      const cls = allClasses.find((c) => c.id === student.classId);
      if (cls) {
        const { error: clsError } = await supabase
          .from('classes')
          .upsert([toDbClass(cls)], { onConflict: 'id' });
        if (clsError) throw clsError;
      }

      const { error } = await supabase
        .from('students')
        .upsert([toDbStudent(student)], { onConflict: 'id' });
      if (error) throw error;

      return { success: true };
    } catch (error) {
      const classified = classifyError(error);
      return {
        success: false,
        errorCode: classified.code,
        errorMessage: classified.message,
      };
    }
  },

  async deleteStudent(studentId: string): Promise<SupabaseSyncResult> {
    if (!supabase) {
      return { success: false, errorCode: 'not_configured' };
    }

    try {
      const { error } = await supabase
        .from('students')
        .delete()
        .eq('id', studentId);
      if (error) throw error;
      return { success: true };
    } catch (error) {
      const classified = classifyError(error);
      return {
        success: false,
        errorCode: classified.code,
        errorMessage: classified.message,
      };
    }
  },

  async upsertFollowUp(
    followUp: FollowUp,
    allClasses: ClassSection[],
    allStudents: Student[]
  ): Promise<SupabaseSyncResult> {
    if (!supabase) {
      return { success: false, errorCode: 'not_configured' };
    }

    try {
      const student = allStudents.find((s) => s.id === followUp.studentId);
      if (student) {
        const cls = allClasses.find((c) => c.id === student.classId);
        if (cls) {
          const { error: clsError } = await supabase
            .from('classes')
            .upsert([toDbClass(cls)], { onConflict: 'id' });
          if (clsError) throw clsError;
        }
        const { error: stuError } = await supabase
          .from('students')
          .upsert([toDbStudent(student)], { onConflict: 'id' });
        if (stuError) throw stuError;
      }

      const { error } = await supabase
        .from('follow_ups')
        .upsert([toDbFollowUp(followUp)], { onConflict: 'id' });
      if (error) throw error;

      return { success: true };
    } catch (error) {
      const classified = classifyError(error);
      return {
        success: false,
        errorCode: classified.code,
        errorMessage: classified.message,
      };
    }
  },

  async updateFollowUpStatus(
    followUpId: string,
    status: FollowUpStatus
  ): Promise<SupabaseSyncResult> {
    if (!supabase) {
      return { success: false, errorCode: 'not_configured' };
    }

    try {
      const { error } = await supabase
        .from('follow_ups')
        .update({ status })
        .eq('id', followUpId);
      if (error) throw error;
      return { success: true };
    } catch (error) {
      const classified = classifyError(error);
      return {
        success: false,
        errorCode: classified.code,
        errorMessage: classified.message,
      };
    }
  },
};

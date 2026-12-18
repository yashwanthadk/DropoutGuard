import { FollowUp, FollowUpActionType, FollowUpStatus } from '../types';
import { ensureSeeded, readJSON, STORAGE_KEYS, writeJSON } from './storage';

export interface CreateFollowUpInput {
  studentId: string;
  date: string;
  actionType: FollowUpActionType;
  notes: string;
  status: FollowUpStatus;
}

export const followUpService = {
  getAllFollowUps(): FollowUp[] {
    ensureSeeded();
    return readJSON<FollowUp[]>(STORAGE_KEYS.FOLLOWUPS, []).sort((a, b) =>
      b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
    );
  },

  createFollowUp(input: CreateFollowUpInput): FollowUp {
    const all = this.getAllFollowUps();
    const item: FollowUp = {
      id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId: input.studentId,
      date: input.date,
      actionType: input.actionType,
      notes: input.notes.trim(),
      status: input.status,
      createdAt: new Date().toISOString(),
    };

    const next = [item, ...all];
    writeJSON<FollowUp[]>(STORAGE_KEYS.FOLLOWUPS, next);
    return item;
  },

  updateStatus(followUpId: string, status: FollowUpStatus): FollowUp[] {
    const all = this.getAllFollowUps();
    const next = all.map((f) => (f.id === followUpId ? { ...f, status } : f));
    writeJSON<FollowUp[]>(STORAGE_KEYS.FOLLOWUPS, next);
    return next;
  },
};

import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { useAppData } from '../../hooks/useAppData';
import { Student } from '../../types';
import {
  validateName,
  validatePhone,
  validateRollNumber,
} from '../../utils/validation';

interface StudentFormModalProps {
  open: boolean;
  editingStudent: Student | null;
  onClose: () => void;
}

export function StudentFormModal({
  open,
  editingStudent,
  onClose,
}: StudentFormModalProps) {
  const { classes, students, createStudent, updateStudent } = useAppData();

  const [name, setName] = useState('');
  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [rollNumber, setRollNumber] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingStudent) {
      setName(editingStudent.name);
      setClassId(editingStudent.classId);
      setRollNumber(editingStudent.rollNumber);
      setParentName(editingStudent.parentName);
      setParentPhone(editingStudent.parentPhone);
    } else {
      setName('');
      setClassId(classes[0]?.id ?? '');
      setRollNumber('');
      setParentName('');
      setParentPhone('');
    }
    setErrors({});
    setSubmitError(null);
  }, [classes, editingStudent, open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const nextErrors: Record<string, string> = {};
    const nameErr = validateName(name, 'Student name');
    if (nameErr) nextErrors.name = nameErr;

    if (!classId) nextErrors.classId = 'Please select a class.';

    const rollErr = validateRollNumber(
      rollNumber,
      classId,
      students,
      editingStudent?.id
    );
    if (rollErr) nextErrors.rollNumber = rollErr;

    const parentErr = validateName(parentName, 'Parent / Guardian name');
    if (parentErr) nextErrors.parentName = parentErr;

    const phoneErr = validatePhone(parentPhone);
    if (phoneErr) nextErrors.parentPhone = phoneErr;

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const result = editingStudent
      ? updateStudent({
          id: editingStudent.id,
          name,
          classId,
          rollNumber,
          parentName,
          parentPhone,
        })
      : createStudent({
          name,
          classId,
          rollNumber,
          parentName,
          parentPhone,
        });

    if (!result.success) {
      setSubmitError(result.error || 'Could not save student.');
      return;
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="student-modal-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {editingStudent ? 'Edit Student' : 'Add New Student'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {editingStudent
                ? 'Update student enrollment and guardian contact details.'
                : 'Enroll a student into a class section with guardian contact info.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-teal-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {submitError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="stu-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Student full name
            </label>
            <input
              id="stu-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((p) => ({ ...p, name: '' }));
              }}
              placeholder="e.g., Aarav Verma"
              className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                errors.name
                  ? 'border-red-400 focus:ring-red-500/30'
                  : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700'
              }`}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="stu-class"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Class section
              </label>
              <select
                id="stu-class"
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  if (errors.classId || errors.rollNumber) {
                    setErrors((p) => ({ ...p, classId: '', rollNumber: '' }));
                  }
                }}
                className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                  errors.classId
                    ? 'border-red-400 focus:ring-red-500/30'
                    : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700'
                }`}
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
              {errors.classId && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.classId}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="stu-roll"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Roll number
              </label>
              <input
                id="stu-roll"
                type="text"
                value={rollNumber}
                onChange={(e) => {
                  setRollNumber(e.target.value);
                  if (errors.rollNumber) setErrors((p) => ({ ...p, rollNumber: '' }));
                }}
                placeholder="e.g., 8A-31"
                className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                  errors.rollNumber
                    ? 'border-red-400 focus:ring-red-500/30'
                    : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700'
                }`}
              />
              {errors.rollNumber && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.rollNumber}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="stu-parent"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Parent / Guardian name
              </label>
              <input
                id="stu-parent"
                type="text"
                value={parentName}
                onChange={(e) => {
                  setParentName(e.target.value);
                  if (errors.parentName) setErrors((p) => ({ ...p, parentName: '' }));
                }}
                placeholder="e.g., Rajesh Verma"
                className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                  errors.parentName
                    ? 'border-red-400 focus:ring-red-500/30'
                    : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700'
                }`}
              />
              {errors.parentName && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.parentName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="stu-phone"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Parent contact number
              </label>
              <input
                id="stu-phone"
                type="tel"
                value={parentPhone}
                onChange={(e) => {
                  setParentPhone(e.target.value);
                  if (errors.parentPhone) setErrors((p) => ({ ...p, parentPhone: '' }));
                }}
                placeholder="+91 98765 43210"
                className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                  errors.parentPhone
                    ? 'border-red-400 focus:ring-red-500/30'
                    : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700'
                }`}
              />
              {errors.parentPhone && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.parentPhone}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-700"
            >
              {editingStudent ? 'Save Changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { Student } from '../types';

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(trimmed)) return 'Enter a valid email address (e.g., name@school.edu.in).';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  return null;
}

export function validateName(name: string, label: string = 'Name'): string | null {
  const trimmed = name.trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length < 2) return `${label} must be at least 2 characters.`;
  if (trimmed.length > 80) return `${label} must be under 80 characters.`;
  return null;
}

export function validatePhone(phone: string): string | null {
  const trimmed = phone.trim();
  if (!trimmed) return 'Parent phone number is required.';
  // Accept +91 XXXXX XXXXX, 0XXXXXXXXXX, or 10-digit Indian mobile numbers starting 6-9 (or standard 10 digits)
  const digits = trimmed.replace(/[\s\-()]/g, '');
  const validIndia = /^(\+91|91|0)?[6-9]\d{9}$/;
  if (!validIndia.test(digits)) {
    return 'Enter a valid 10-digit mobile number (e.g., +91 98765 43210).';
  }
  return null;
}

export function normalizePhoneDisplay(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const tenDigits = digits.length > 10 ? digits.slice(-10) : digits;
  if (tenDigits.length === 10) {
    return `+91 ${tenDigits.slice(0, 5)} ${tenDigits.slice(5)}`;
  }
  return phone.trim();
}

export function validateRollNumber(
  rollNumber: string,
  classId: string,
  existingStudents: Student[],
  editingStudentId?: string
): string | null {
  const trimmed = rollNumber.trim();
  if (!trimmed) return 'Roll number is required.';
  if (!/^[A-Za-z0-9\-]{1,12}$/.test(trimmed)) {
    return 'Roll number can only include letters, numbers, or hyphens (max 12 chars).';
  }
  const duplicate = existingStudents.find(
    (s) =>
      s.classId === classId &&
      s.rollNumber.trim().toLowerCase() === trimmed.toLowerCase() &&
      s.id !== editingStudentId
  );
  if (duplicate) {
    return `Roll number "${trimmed}" is already assigned to ${duplicate.name} in this class.`;
  }
  return null;
}

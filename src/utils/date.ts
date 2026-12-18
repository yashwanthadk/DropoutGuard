import { DateRangePreset } from '../types';

export function toLocalDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return toLocalDateISO(new Date());
}

export function parseLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '';
  const date = parseLocalDate(isoDate);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const date = parseLocalDate(isoDate);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatDayName(isoDate: string): string {
  if (!isoDate) return '';
  const date = parseLocalDate(isoDate);
  return date.toLocaleDateString('en-IN', { weekday: 'short' });
}

export function formatMonthYear(isoDate: string): string {
  if (!isoDate) return '';
  const date = parseLocalDate(isoDate);
  return date.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatSavedTimestamp(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return '—';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isFutureDate(isoDate: string): boolean {
  return isoDate > getTodayISO();
}

export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/**
 * Generates N school days (Mon-Fri) ending on or before the reference date.
 */
export function getPastSchoolDays(count: number, endDate: Date = new Date()): string[] {
  const days: string[] = [];
  const cursor = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());

  while (days.length < count) {
    if (!isWeekend(cursor)) {
      days.unshift(toLocalDateISO(cursor));
    }
    cursor.setDate(cursor.getDate() - 1);
  }

  return days;
}

export function getDateRangeCutoff(preset: DateRangePreset, referenceDateISO: string = getTodayISO()): string | null {
  if (preset === 'all') return null;
  const daysBack = preset === '7d' ? 7 : preset === '14d' ? 14 : 30;
  const ref = parseLocalDate(referenceDateISO);
  ref.setDate(ref.getDate() - (daysBack - 1));
  return toLocalDateISO(ref);
}

/**
 * Returns the Monday ISO string for the week containing isoDate.
 */
export function getWeekStartISO(isoDate: string): string {
  const date = parseLocalDate(isoDate);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return toLocalDateISO(date);
}

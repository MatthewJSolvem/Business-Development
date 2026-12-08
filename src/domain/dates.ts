import type { IsoDate } from './types';

/** A calendar month as "YYYY-MM". */
export type MonthKey = string;

export function monthKey(date: IsoDate): MonthKey {
  return date.slice(0, 7);
}

export function monthKeyOf(year: number, month1to12: number): MonthKey {
  return `${year}-${String(month1to12).padStart(2, '0')}`;
}

export function firstOfMonth(date: IsoDate): IsoDate {
  return `${date.slice(0, 7)}-01`;
}

/** Today in South African time (UTC+2, no daylight saving), as YYYY-MM-DD. */
export function todayInSouthAfrica(now: Date = new Date()): IsoDate {
  return new Date(now.getTime() + 2 * 3600_000).toISOString().slice(0, 10);
}

export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** The financial year starts in March. FY 2026 runs from 1 March 2026 to 28 February 2027. */
export function fiscalYearOf(date: IsoDate): number {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  return m >= 3 ? y : y - 1;
}

export function fiscalYearLabel(fy: number): string {
  return `FY ${fy}/${String((fy + 1) % 100).padStart(2, '0')}`;
}

export function monthsOfFiscalYear(fy: number): MonthKey[] {
  return Array.from({ length: 12 }, (_, i) => {
    const m = ((i + 2) % 12) + 1;
    return monthKeyOf(m >= 3 ? fy : fy + 1, m);
  });
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthLabel(key: MonthKey): string {
  return `${MONTH_NAMES[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
}

/** "Sep – Nov 2026", "Nov 2026", or "Sep 2026, Nov 2026" for months with gaps. */
export function periodLabel(months: MonthKey[]): string {
  if (months.length === 0) return 'No months selected';
  const sorted = [...months].sort();
  if (sorted.length === 1) return monthLabel(sorted[0]);
  const contiguous = sorted.every((k, i) => i === 0 || nextMonth(sorted[i - 1]) === k);
  if (!contiguous) return sorted.map(monthLabel).join(', ');
  const a = monthLabel(sorted[0]), b = monthLabel(sorted[sorted.length - 1]);
  return a.slice(4) === b.slice(4) ? `${a.slice(0, 3)} – ${b}` : `${a} – ${b}`;
}

export function nextMonth(key: MonthKey): MonthKey {
  const y = Number(key.slice(0, 4)), m = Number(key.slice(5, 7));
  return m === 12 ? monthKeyOf(y + 1, 1) : monthKeyOf(y, m + 1);
}

export function previousMonth(key: MonthKey): MonthKey {
  const y = Number(key.slice(0, 4)), m = Number(key.slice(5, 7));
  return m === 1 ? monthKeyOf(y - 1, 12) : monthKeyOf(y, m - 1);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** The same months one year earlier, for "same period last year". */
export function yearEarlier(months: MonthKey[]): MonthKey[] {
  return months.map((k) => `${Number(k.slice(0, 4)) - 1}${k.slice(4)}`);
}

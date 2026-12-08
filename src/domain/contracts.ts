import { daysBetween } from './dates';
import type { Contract, IsoDate } from './types';

/** Reminders go to the owner 180, 90, 60 and 30 days before the end date (agreed). */
export const REMINDER_DAYS = [180, 90, 60, 30] as const;

const CLOSED: Contract['status'][] = ['Renewed', 'Not renewed'];

export function daysToEnd(c: Contract, today: IsoDate): number | null {
  return c.endDate ? daysBetween(today, c.endDate) : null;
}

/** Still needs a renewal decision: not marked Renewed or Not renewed. */
export function isUndecided(c: Contract): boolean {
  return !CLOSED.includes(c.status);
}

/** Contracts ending within the next `days` days that still need a decision. */
export function dueWithin(contracts: Contract[], today: IsoDate, days: number): Contract[] {
  return contracts.filter((c) => { const d = daysToEnd(c, today); return isUndecided(c) && d !== null && d >= 0 && d <= days; });
}

/** Past their end date with no decision recorded. */
export function pastEnd(contracts: Contract[], today: IsoDate): Contract[] {
  return contracts.filter((c) => { const d = daysToEnd(c, today); return isUndecided(c) && d !== null && d < 0; });
}

/**
 * The reminder due today, if any: on the 180, 90, 60 and 30 day marks, then weekly after the end date
 * until the contract is marked Renewed or Not renewed (agreed). Runs once a day in the scheduled job.
 */
export function reminderToday(c: Contract, today: IsoDate): string | null {
  const d = daysToEnd(c, today);
  if (d === null || !isUndecided(c)) return null;
  if ((REMINDER_DAYS as readonly number[]).includes(d)) return `${c.name} ends in ${d} days`;
  if (d < 0 && (-d) % 7 === 0) return `${c.name} ended ${-d} days ago and has no renewal decision`;
  return null;
}

/** The most recent reminder mark the contract has passed, for the in-app notice list. */
export function currentReminder(c: Contract, today: IsoDate): string | null {
  const d = daysToEnd(c, today);
  if (d === null || !isUndecided(c)) return null;
  if (d < 0) return `${c.name} ended ${-d} days ago with no renewal decision`;
  const mark = [...REMINDER_DAYS].reverse().find((m) => d <= m);
  return mark ? `${c.name} ends in ${d} days` : null;
}

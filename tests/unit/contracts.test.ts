import { describe, expect, it } from 'vitest';
import { currentReminder, dueWithin, pastEnd, reminderToday } from '../../src/domain/contracts';
import type { Contract } from '../../src/domain/types';

const c = (endDate: string, status: Contract['status'] = 'Active'): Contract => ({
  id: endDate, name: 'SLA', number: null, clientId: null, clientName: '', company: null, ownerId: 'u1', ownerName: '', type: 'SLA',
  startDate: null, endDate, value: 100, status, sourceOpportunityId: null, renewalOpportunityId: null,
});
const T = '2026-12-08';

describe('renewal reminders', () => {
  it.each([[180, '2027-06-06'], [90, '2027-03-08'], [60, '2027-02-06'], [30, '2027-01-07']])('fires %i days before the end', (_, end) => {
    expect(reminderToday(c(end), T)).toMatch(/ends in/);
  });
  it('does not fire between the marks', () => expect(reminderToday(c('2027-02-07'), T)).toBeNull());
  it('fires weekly after the end date', () => {
    expect(reminderToday(c('2026-12-01'), T)).toMatch(/ended 7 days ago/);
    expect(reminderToday(c('2026-12-02'), T)).toBeNull();
  });
  it('stops once the contract is Renewed or Not renewed', () => {
    expect(reminderToday(c('2027-01-07', 'Renewed'), T)).toBeNull();
    expect(reminderToday(c('2026-12-01', 'Not renewed'), T)).toBeNull();
  });
  it('shows the current reminder in the app between marks', () => {
    expect(currentReminder(c('2027-02-07'), T)).toBe('SLA ends in 61 days');
    expect(currentReminder(c('2028-01-01'), T)).toBeNull();
  });
});

describe('renewal windows', () => {
  const list = [c('2026-12-20'), c('2027-02-01'), c('2027-05-01'), c('2026-11-01'), c('2026-12-10', 'Renewed')];
  it('counts undecided contracts ending within a window', () => {
    expect(dueWithin(list, T, 30).map((x) => x.endDate)).toEqual(['2026-12-20']);
    expect(dueWithin(list, T, 180)).toHaveLength(3);
  });
  it('lists contracts past their end with no decision', () => expect(pastEnd(list, T).map((x) => x.endDate)).toEqual(['2026-11-01']));
});

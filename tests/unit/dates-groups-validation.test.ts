import { describe, expect, it } from 'vitest';
import { fiscalYearLabel, fiscalYearOf, monthsOfFiscalYear, periodLabel, todayInSouthAfrica } from '../../src/domain/dates';
import { groupOf } from '../../src/domain/groups';
import { COMPANIES } from '../../src/domain/choices';
import { emptyDraft, validateDraft } from '../../src/domain/validation';
import { rand, randShort } from '../../src/domain/format';

describe('financial year (starts in March)', () => {
  it('February belongs to the previous financial year', () => {
    expect(fiscalYearOf('2027-02-28')).toBe(2026);
    expect(fiscalYearOf('2026-03-01')).toBe(2026);
    expect(fiscalYearLabel(2026)).toBe('FY 2026/27');
  });
  it('runs March to February', () => {
    const m = monthsOfFiscalYear(2026);
    expect(m[0]).toBe('2026-03');
    expect(m[11]).toBe('2027-02');
  });
});

describe('period labels for the month picker', () => {
  it('joins neighbouring months into a range', () => expect(periodLabel(['2026-11', '2026-09', '2026-10'])).toBe('Sep – Nov 2026'));
  it('lists months with gaps', () => expect(periodLabel(['2026-09', '2026-11'])).toBe('Sep 2026, Nov 2026'));
  it('spans years', () => expect(periodLabel(['2026-12', '2027-01'])).toBe('Dec 2026 – Jan 2027'));
});

it('today is taken in South African time', () => {
  expect(todayInSouthAfrica(new Date('2026-12-08T22:30:00Z'))).toBe('2026-12-09');
});

describe('company groups', () => {
  it('puts Inzalo Pay, Assets, BI and PRM under Inzalo', () => {
    for (const c of ['Inzalo Pay', 'Assets', 'BI', 'PRM', 'Inzalo PMS', 'Inzalo SDC'] as const) expect(groupOf(c)).toBe('Inzalo');
  });
  it('keeps R-Data and Solvem separate', () => {
    expect(groupOf('R-Data')).toBe('R-Data');
    expect(groupOf('Solvem')).toBe('Solvem');
  });
  it('maps every company', () => COMPANIES.forEach((c) => expect(groupOf(c)).not.toBeNull()));
});

describe('required fields for a new opportunity', () => {
  const good = { ...emptyDraft(), name: 'Deal', clientId: 'a1', company: 'Solvem' as const, salesType: 'SLA' as const, forecast: 1000, expectedCloseDate: '2027-01-31' };
  it('accepts a complete draft', () => expect(validateDraft(good)).toEqual({}));
  it('flags every missing required field', () => {
    expect(Object.keys(validateDraft(emptyDraft())).sort()).toEqual(['clientId', 'company', 'expectedCloseDate', 'forecast', 'name', 'salesType']);
  });
  it.each(['Tender', 'Client - RFP', 'Direct - RFP'] as const)('needs a proposal deadline for %s', (t) => {
    expect(validateDraft({ ...good, salesType: t }).proposalDeadline).toBeTruthy();
    expect(validateDraft({ ...good, salesType: t, proposalDeadline: '2027-01-01' })).toEqual({});
  });
  it.each(['Client - RFQ', 'Direct - RFQ', 'SLA'] as const)('does not need a proposal deadline for %s', (t) => {
    expect(validateDraft({ ...good, salesType: t })).toEqual({});
  });
  it('rejects a zero forecast', () => expect(validateDraft({ ...good, forecast: 0 }).forecast).toBeTruthy());
});

describe('rand formatting', () => {
  it('formats full amounts', () => expect(rand(-1234567.4)).toBe('−R 1,234,567'));
  it('formats short amounts', () => expect(randShort(18_250_000)).toBe('R 18.25M'));
});

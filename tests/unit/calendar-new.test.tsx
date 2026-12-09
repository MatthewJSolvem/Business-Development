import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { planActivityBody } from '../../src/data/dataverse/mapping';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { validatePlan } from '../../src/domain/activityLog';

const TODAY = '2026-12-08';
const base = { kind: 'Meeting' as const, subject: 'SLA terms', accountId: 'a1', opportunityId: null, date: '2026-12-15', start: '09:00', end: '10:00', location: '', note: '', group: 'Inzalo' as const };

describe('New activity on the calendar', () => {
  it('checks the subject, account, date and times', () => {
    expect(validatePlan(base, TODAY)).toEqual({});
    expect(Object.keys(validatePlan({ ...base, subject: '', accountId: '', date: '2026-12-01', end: '08:00' }, TODAY)).sort()).toEqual(['accountId', 'date', 'end', 'subject']);
  });

  it('needs a company, and allows several days but not a last day before the first', () => {
    expect(validatePlan({ ...base, group: null }, TODAY)).toEqual({ group: 'Choose the company.' });
    expect(validatePlan({ ...base, endDate: '2026-12-17', end: '08:00' }, TODAY)).toEqual({});
    expect(Object.keys(validatePlan({ ...base, endDate: '2026-12-14' }, TODAY))).toEqual(['endDate']);
    expect(planActivityBody({ ...base, endDate: '2026-12-17', end: '16:00' }, 'X')).toMatchObject({ scheduledstart: '2026-12-15T09:00:00+02:00', scheduledend: '2026-12-17T16:00:00+02:00' });
  });

  it('books a scheduled appointment in SA time against the deal or account', () => {
    expect(planActivityBody(base, 'Great Kei Local Municipality')).toEqual({
      subject: 'Meeting: SLA terms', location: 'Great Kei Local Municipality',
      scheduledstart: '2026-12-15T09:00:00+02:00', scheduledend: '2026-12-15T10:00:00+02:00', category: 'Inzalo',
      'regardingobjectid_account_appointment@odata.bind': '/accounts(a1)',
    });
    expect(planActivityBody({ ...base, opportunityId: 'o9' }, 'X')).toHaveProperty(['regardingobjectid_opportunity_appointment@odata.bind'], '/opportunities(o9)');
  });

  it('adds an activity from a day in the calendar and shows it there', async () => {
    window.location.hash = '#/calendar';
    const source = new SampleDataSource(TODAY);
    render(<App source={source} today={TODAY} />);
    await waitFor(() => expect(screen.queryAllByText('Loading…')).toHaveLength(0));
    const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: 'Add an activity on 2026-12-15' }));
    const sheet = screen.getByRole('dialog', { name: 'New activity' });
    expect(within(sheet).getByLabelText('Date')).toHaveValue('2026-12-15');
    await u.type(within(sheet).getByRole('textbox', { name: /What it is about/ }), 'SLA terms');
    await u.selectOptions(within(sheet).getByRole('combobox', { name: /Municipality or account/ }), 'a1');
    await u.click(within(sheet).getByRole('button', { name: 'Add to calendar' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Activity added'));
    const acts = await source.listActivities('2026-12-15', '2026-12-16');
    expect(acts.some((a) => a.subject === 'Meeting: SLA terms' && a.state === 'Scheduled' && a.start === '2026-12-15T09:00:00+02:00')).toBe(true);
    expect(screen.getAllByText(/09:00 Meeting: SLA terms/).length).toBeGreaterThan(0);
  });
});

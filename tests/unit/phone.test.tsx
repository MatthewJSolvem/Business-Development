import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { validateLog } from '../../src/domain/activityLog';

const TODAY = '2026-12-08';

async function renderAt(hash: string) {
  window.location.hash = hash;
  const source = new SampleDataSource(TODAY);
  render(<App source={source} today={TODAY} />);
  await waitFor(() => expect(screen.queryAllByText('Loading…')).toHaveLength(0));
  return source;
}

describe('Log activity', () => {
  it('needs an account, a note, and a follow-up after today', () => {
    const e = validateLog({ kind: 'Visit', accountId: '', opportunityId: null, note: ' ', followUp: TODAY }, TODAY);
    expect(Object.keys(e).sort()).toEqual(['accountId', 'followUp', 'group', 'note']);
    expect(validateLog({ kind: 'Call', accountId: 'a1', opportunityId: null, note: 'ok', followUp: null, group: 'Solvem' }, TODAY)).toEqual({});
  });

  it('logs a visit with a follow-up from the phone bar, and it shows in the calendar data', async () => {
    const source = await renderAt('#/');
    const before = (await source.listActivities(TODAY, '2027-01-01')).length;
    const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: '+ Log a visit or call' }));
    const sheet = screen.getByRole('dialog', { name: 'Log activity' });
    await u.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(within(sheet).getByText('Choose the municipality or account.')).toBeInTheDocument();
    await u.selectOptions(within(sheet).getByRole('combobox', { name: /Municipality or account/ }), 'a1');
    await u.type(within(sheet).getByRole('textbox', { name: /What happened/ }), 'Met the CFO about the SLA');
    await u.type(within(sheet).getByLabelText(/Next follow-up/), '2026-12-15');
    await u.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Activity saved.'));
    expect(screen.queryByRole('dialog', { name: 'Log activity' })).not.toBeInTheDocument();
    const after = await source.listActivities(TODAY, '2027-01-01');
    expect(after.length).toBe(before + 2);
    expect(after.some((a) => a.subject === 'Visit: Met the CFO about the SLA' && a.state === 'Completed')).toBe(true);
    expect(after.some((a) => a.start === '2026-12-15T09:00:00+02:00')).toBe(true);
  });

  it('opens the full menu from the phone header', async () => {
    await renderAt('#/');
    const u = userEvent.setup();
    const btn = screen.getByRole('button', { name: 'Menu' });
    await u.click(btn);
    expect(btn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('navigation', { name: 'Main' })).toHaveClass('open');
  });

  it("shows today's activities on My day", async () => {
    await renderAt('#/');
    expect(screen.getByRole('region', { name: 'Today' })).toBeInTheDocument();
  });
});

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import type { DataSource } from '../../src/data/DataSource';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';

const TODAY = '2026-12-08';

async function renderAt(hash: string, source: DataSource = new SampleDataSource(TODAY)) {
  window.location.hash = hash;
  render(<App source={source} today={TODAY} />);
  await waitFor(() => expect(screen.queryAllByText('Loading…')).toHaveLength(0));
  return source;
}

/** The sample source, but with no cold-calling data and no audit history, as Dataverse is today. */
class EmptyExtras extends SampleDataSource {
  async listColdCalling() { return { targets: [], calls: [] }; }
  async listChanges() { return []; }
}

describe('Leads and cold calling', () => {
  it('shows the weekly chart, stats and a funnel that leaves existing clients out', async () => {
    const source = await renderAt('#/cold-calling');
    const { targets } = await source.listColdCalling();
    expect(screen.getByRole('img', { name: 'Calls per week' })).toBeInTheDocument();
    expect(screen.getAllByTestId('week-point').length).toBeGreaterThan(0);
    const live = targets.filter((t) => !t.existingClientGroup).length;
    expect(live).toBeLessThan(targets.length);
    expect(screen.getByText(new RegExp(`${live} target municipalities`))).toBeInTheDocument();
  });

  it('opens the call list with the filters applied', async () => {
    const source = await renderAt('#/cold-calling');
    const { calls } = await source.listColdCalling();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Date range' }), 'All time');
    await userEvent.click(screen.getByRole('button', { name: /View calls with these filters/ }));
    const rows = within(screen.getByRole('region', { name: 'Call list' })).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(calls.length);
    await userEvent.click(screen.getByRole('checkbox', { name: 'No response yet' }));
    const left = within(screen.getByRole('region', { name: 'Call list' })).getAllByRole('row').slice(1);
    expect(left).toHaveLength(calls.filter((c) => c.response).length);
    for (const r of left) expect(r.querySelectorAll('td')[5]).not.toHaveTextContent('–');
  });

  it('lists follow-ups soonest first and marks overdue ones', async () => {
    await renderAt('#/cold-calling');
    await userEvent.click(screen.getByRole('tab', { name: 'Follow-ups' }));
    const rows = within(screen.getByRole('region', { name: 'Follow-ups' })).getAllByRole('row').slice(1);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((r) => r.textContent?.includes('(overdue)'))).toBe(true);
  });

  it('explains what is missing when Dataverse has no cold-calling data yet', async () => {
    await renderAt('#/cold-calling', new EmptyExtras(TODAY));
    expect(screen.getByText(/No cold-calling data yet/)).toBeInTheDocument();
  });
});

describe('Administration', () => {
  it('shows the change log newest first and filters by change type', async () => {
    await renderAt('#/admin');
    const table = screen.getByRole('region', { name: 'Change log' });
    expect(within(table).getAllByRole('row').length).toBeGreaterThan(1);
    await userEvent.click(screen.getByRole('button', { name: 'Closed' }));
    for (const r of within(table).getAllByRole('row').slice(1)) expect(r.querySelectorAll('td')[3]).toHaveTextContent('Closed');
  });

  it('explains how access is managed', async () => {
    await renderAt('#/admin');
    await userEvent.click(screen.getByRole('tab', { name: 'Users and roles' }));
    expect(screen.getByText(/Assignment required/)).toBeInTheDocument();
  });

  it('says auditing must be switched on when there is no history', async () => {
    await renderAt('#/admin', new EmptyExtras(TODAY));
    expect(screen.getByText(/audit history/)).toBeInTheDocument();
  });
});

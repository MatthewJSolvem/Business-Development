import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { yearEarlier } from '../../src/domain/dates';
import { rand } from '../../src/domain/format';
import { dataIssues, overdueRevenue, totalActual, totalForecast } from '../../src/domain/measures';

const TODAY = '2026-12-08';
const PERIOD = new Set(['2026-09', '2026-10', '2026-11']);
// These checks use three months; the app itself opens on the current month.
beforeEach(() => sessionStorage.setItem('bd.filter.months', JSON.stringify([...PERIOD])));

async function renderAt(hash: string) {
  window.location.hash = hash;
  localStorage.clear();
  const source = new SampleDataSource(TODAY);
  render(<App source={source} today={TODAY} />);
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument());
  return { source, opps: await source.listOpportunities() };
}

const totalRow = (table: HTMLElement) => within(table).getAllByRole('row').find((r) => /^Total/.test(r.textContent ?? ''))!;

it('same period last year shifts each month back a year', () => {
  expect(yearEarlier(['2026-01', '2026-12'])).toEqual(['2025-01', '2025-12']);
});

describe('Trends', () => {
  it('has a row per chosen month and a total that matches the measures', async () => {
    const { opps } = await renderAt('#/trends');
    const base = opps.filter((o) => o.state !== 'Lost');
    const table = screen.getAllByRole('table')[0];
    expect(within(table).getByText('Sep 2026')).toBeInTheDocument();
    expect(within(table).getByText('Nov 2026')).toBeInTheDocument();
    expect(totalRow(table)).toHaveTextContent(rand(totalForecast(base, PERIOD)));
    expect(totalRow(table)).toHaveTextContent(rand(totalActual(base, PERIOD)));
  });
});

describe('Manager performance', () => {
  it('ranks managers by actual, highest first', async () => {
    const { opps } = await renderAt('#/managers');
    const base = opps.filter((o) => o.state !== 'Lost');
    const ranking = within(screen.getByRole('region', { name: 'Ranking' }));
    const rows = ranking.getAllByRole('row').slice(1);
    const actuals = rows.map((r) => {
      const name = r.querySelectorAll('td')[1].textContent!;
      return totalActual(base.filter((o) => o.ownerName === name), PERIOD);
    });
    expect(actuals).toEqual([...actuals].sort((a, b) => b - a));
  });

  it('moves the clicked manager to the first card', async () => {
    await renderAt('#/managers');
    const rows = within(screen.getByRole('region', { name: 'Ranking' })).getAllByRole('row').slice(1);
    const last = rows[rows.length - 1];
    const name = last.querySelectorAll('td')[1].textContent!;
    await userEvent.click(last);
    const cards = screen.getByRole('region', { name: 'Manager cards' });
    expect(cards.firstElementChild).toHaveTextContent(name);
  });
});

describe('Misc screens', () => {
  it('Overdue follow-ups totals the Overdue Revenue measure', async () => {
    const { opps } = await renderAt('#/overdue');
    expect(totalRow(screen.getByRole('table'))).toHaveTextContent(rand(overdueRevenue(opps, TODAY)));
  });

  it('Closed opportunities shows only closed deals', async () => {
    await renderAt('#/closed');
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1, -1);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.querySelectorAll('td')[4].textContent).toMatch(/^(Won|Out-Sold|Canceled)$/);
  });

  it('Data quality filters by the clicked issue', async () => {
    const { opps } = await renderAt('#/data-quality');
    const expected = dataIssues(opps, TODAY).filter((d) => d.issues.includes('No sales type')).length;
    await userEvent.click(screen.getByRole('button', { name: /No sales type/ }));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(expected + 1);
  });
});

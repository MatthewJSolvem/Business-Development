import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { compareKeys, sortKey, Table } from '../../src/ui/Table';
import { Money } from '../../src/ui/bits';

const TODAY = '2026-12-08';

async function renderAt(hash: string) {
  const source = new SampleDataSource(TODAY);
  window.location.hash = hash;
  render(<App source={source} today={TODAY} />);
  await waitFor(() => expect(screen.queryAllByText('Loading…')).toHaveLength(0));
  return source;
}

const bodyRows = (table: HTMLElement) => within(table).getAllByRole('row').slice(1);
const column = (table: HTMLElement, i: number) => bodyRows(table).filter((r) => !r.classList.contains('total')).map((r) => r.querySelectorAll('td')[i].textContent ?? '');

describe('sort keys', () => {
  it('reads rand, percentages, dates and empty cells', () => {
    expect(sortKey('R 1,234,500')).toBe(1234500);
    expect(sortKey('−R 50')).toBe(-50);
    expect(sortKey('+R 7')).toBe(7);
    expect(sortKey('95%')).toBe(95);
    expect(sortKey('R 1.5M')).toBe(1.5e6);
    expect(sortKey('30 Jun 2027')).toBeGreaterThan(sortKey('31 Dec 2026') as number);
    expect(sortKey('–')).toBeNull();
    expect(sortKey('None')).toBeNull();
    expect(compareKeys('Item 2', 'Item 10')).toBeLessThan(0);
  });
});

describe('sortable tables', () => {
  function Demo() {
    return (
      <Table>
        <thead><tr><th>Name</th><th className="num">Value</th></tr></thead>
        <tbody>
          <tr><td>Bravo</td><td><Money value={300} /></td></tr>
          <tr><td>alpha</td><td>–</td></tr>
          <tr><td>Charlie</td><td><Money value={20} /></td></tr>
          <tr className="total"><td>Total</td><td>R 320</td></tr>
        </tbody>
      </Table>
    );
  }

  it('sorts ascending on the first click and descending on the second, keeping totals and blanks last', async () => {
    render(<Demo />);
    const table = screen.getByRole('table');
    await userEvent.click(screen.getByRole('button', { name: /Value/ }));
    expect(column(table, 0)).toEqual(['Charlie', 'Bravo', 'alpha']);
    expect(screen.getByRole('columnheader', { name: /Value/ })).toHaveAttribute('aria-sort', 'ascending');
    await userEvent.click(screen.getByRole('button', { name: /Value/ }));
    expect(column(table, 0)).toEqual(['Bravo', 'Charlie', 'alpha']);
    expect(screen.getByRole('columnheader', { name: /Value/ })).toHaveAttribute('aria-sort', 'descending');
    await userEvent.click(screen.getByRole('button', { name: /Name/ }));
    expect(column(table, 0)).toEqual(['alpha', 'Bravo', 'Charlie']);
    expect(bodyRows(table).at(-1)).toHaveClass('total');
  });

  it('sorts the Opportunities list by forecast and by expected close', async () => {
    await renderAt('#/opportunities');
    const table = screen.getByRole('table');
    await userEvent.click(screen.getByRole('button', { name: /Forecast/ }));
    await userEvent.click(screen.getByRole('button', { name: /Forecast/ }));
    const values = column(table, 5).map((t) => sortKey(t)).filter((v): v is number => typeof v === 'number');
    expect(values.length).toBeGreaterThan(2);
    expect(values).toEqual([...values].sort((a, b) => b - a));
    await userEvent.click(screen.getByRole('button', { name: /Expected close/ }));
    const dates = column(table, 6).map((t) => sortKey(t)).filter((v): v is number => typeof v === 'number');
    expect(dates).toEqual([...dates].sort((a, b) => a - b));
  });

  it('keeps each company group together with its companies in Sales summary', async () => {
    await renderAt('#/sales');
    const table = within(screen.getByRole('region', { name: 'By company group' })).getByRole('table');
    await userEvent.click(bodyRows(table)[0]);
    await userEvent.click(screen.getByRole('button', { name: /Forecast/ }));
    const rows = bodyRows(table);
    const open = rows.findIndex((r) => r.getAttribute('aria-expanded') === 'true');
    expect(rows[open + 1].getAttribute('aria-expanded')).toBeNull(); // a company row follows its group
    expect(rows.at(-1)).toHaveClass('total');
  });
});

describe('Opportunities month filter', () => {
  it('shows every month by default and narrows to the picked months', async () => {
    const source = await renderAt('#/opportunities');
    const open = (await source.listOpportunities()).filter((o) => o.state === 'Open');
    const table = screen.getByRole('table');
    expect(column(table, 0)).toHaveLength(open.length);
    expect(screen.getByRole('button', { name: /Any month/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Any month/ }));
    await userEvent.click(screen.getByRole('button', { name: 'This month' }));
    const dec = open.filter((o) => o.expectedCloseDate?.startsWith('2026-12'));
    expect(column(table, 0).sort()).toEqual(dec.map((o) => o.name).sort());
  });

  it('filters won deals by the month they closed', async () => {
    const source = await renderAt('#/opportunities');
    await userEvent.click(screen.getByRole('button', { name: 'Won' }));
    await userEvent.click(screen.getByRole('button', { name: /Any month/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Last month' }));
    const won = (await source.listOpportunities()).filter((o) => o.state === 'Won' && o.actualCloseDate?.startsWith('2026-11'));
    expect(column(screen.getByRole('table'), 0).sort()).toEqual(won.map((o) => o.name).sort());
  });
});

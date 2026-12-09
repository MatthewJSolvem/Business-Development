import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { cellNumber, sheetNames, tableRows } from '../../src/ui/exporting';

describe('Excel export', () => {
  it('turns shown amounts into numbers Excel can add up', () => {
    expect(cellNumber('R 1,234,567')).toEqual({ value: 1234567, percent: false });
    expect(cellNumber('−R 30,797,984')).toEqual({ value: -30797984, percent: false });
    expect(cellNumber('+R 5,489,740')).toEqual({ value: 5489740, percent: false });
    expect(cellNumber('116%')).toEqual({ value: 1.16, percent: true });
    expect(cellNumber('R 12.65M')).toEqual({ value: 12650000, percent: false });
    expect(cellNumber('43d')).toEqual({ value: 43, percent: false });
    expect(cellNumber('Great Kei')).toBeNull();
    expect(cellNumber('8 Dec 2026')).toBeNull();
  });

  it('keeps header, rows and totals in order, with spanned cells lined up', () => {
    const t = document.createElement('table');
    t.innerHTML = '<thead><tr><th>Client<span class="sortmark">▲</span></th><th class="num">Forecast<span class="sortmark">↕</span></th><th>Close</th></tr></thead><tbody><tr><td>Great Kei</td><td class="num">R 1,000</td><td>8 Dec</td></tr><tr class="total"><td colspan="1">Total</td><td class="num">R 1,000</td><td></td></tr></tbody>';
    const rows = tableRows(t);
    expect(rows[0]).toMatchObject([{ value: 'Client', fontWeight: 'bold' }, { value: 'Forecast' }, { value: 'Close' }]);
    expect(rows[1]).toMatchObject([{ value: 'Great Kei' }, { value: 1000, type: Number }, { value: '8 Dec' }]);
    expect(rows[2][1]).toMatchObject({ value: 1000, fontWeight: 'bold' });
  });

  it('makes valid, unique sheet names', () => {
    expect(sheetNames(['By company group', 'By company group', 'A/B: test?', ''])).toEqual(['By company group', 'By company group 2', 'A B  test', 'Table 4']);
  });

  it('offers Excel and PDF from every page', async () => {
    window.location.hash = '#/sales';
    render(<App source={new SampleDataSource('2026-12-08')} today="2026-12-08" />);
    await waitFor(() => expect(screen.queryAllByText('Loading…')).toHaveLength(0));
    await userEvent.click(screen.getByRole('button', { name: /Export/ }));
    expect(screen.getByRole('menuitem', { name: /Excel/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /PDF/ })).toBeInTheDocument();
  });
});

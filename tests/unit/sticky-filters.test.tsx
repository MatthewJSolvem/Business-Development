import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { clearStickyFilters } from '../../src/app/sticky';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';

const TODAY = '2026-12-08';
const nav = () => within(screen.getAllByRole('navigation')[0]);

async function start(hash: string) {
  window.location.hash = hash;
  const view = render(<App source={new SampleDataSource(TODAY)} today={TODAY} />);
  await waitFor(() => expect(screen.queryAllByText('Loading…')).toHaveLength(0));
  return view;
}

describe('filters between screens', () => {
  it('keeps the company group and a screen\'s own filters when you come back', async () => {
    await start('#/opportunities');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Company group' }), 'Solvem');
    await userEvent.click(screen.getByRole('button', { name: 'Won' }));
    await userEvent.click(nav().getByRole('link', { name: 'Sales summary' }));
    expect(await screen.findByRole('combobox', { name: 'Company group' })).toHaveValue('Solvem');
    await userEvent.click(nav().getByRole('link', { name: 'Opportunities' }));
    expect(await screen.findByRole('combobox', { name: 'Company group' })).toHaveValue('Solvem');
    expect(screen.getByRole('button', { name: 'Won', pressed: true })).toBeInTheDocument();
  });

  it('keeps them after the page reloads in the same tab, and starts fresh in a new tab', async () => {
    const first = await start('#/opportunities');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Company group' }), 'R-Data');
    first.unmount();
    const second = await start('#/opportunities');
    expect(screen.getByRole('combobox', { name: 'Company group' })).toHaveValue('R-Data');
    second.unmount();
    clearStickyFilters(); // what closing the tab does to session storage
    await start('#/opportunities');
    expect(screen.getByRole('combobox', { name: 'Company group' })).toHaveValue('All');
  });
});

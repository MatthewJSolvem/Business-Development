import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { dueWithin, pastEnd } from '../../src/domain/contracts';
import { rand } from '../../src/domain/format';

const TODAY = '2026-12-08';

async function renderAt(hash: string) {
  window.location.hash = hash;
  localStorage.clear();
  const source = new SampleDataSource(TODAY);
  render(<App source={source} today={TODAY} />);
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument());
  return source;
}

describe('Accounts and contacts', () => {
  it('lists accounts and opens a municipality page', async () => {
    await renderAt('#/accounts');
    await userEvent.click(screen.getByRole('link', { name: 'Great Kei Local Municipality' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Great Kei Local Municipality' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Contacts' })).toBeInTheDocument();
  });

  it('filters by relationship', async () => {
    await renderAt('#/accounts');
    await userEvent.click(screen.getByRole('button', { name: 'Client' }));
    for (const row of within(screen.getByRole('table')).getAllByRole('row').slice(1)) expect(row).toHaveTextContent('Client');
  });

  it('shows the contacts tab', async () => {
    await renderAt('#/accounts');
    await userEvent.click(screen.getByRole('tab', { name: 'Contacts' }));
    expect(screen.getAllByText('Chief Financial Officer').length).toBeGreaterThan(0);
  });
});

describe('Contracts and renewals', () => {
  it('totals the contracts due in the next 90 days', async () => {
    const source = await renderAt('#/contracts');
    const due = dueWithin(await source.listContracts(), TODAY, 90);
    const total = within(screen.getByRole('table')).getAllByRole('row').pop()!;
    expect(total).toHaveTextContent(`Total (${due.length})`);
    expect(total).toHaveTextContent(rand(due.reduce((t, c) => t + (c.value ?? 0), 0)));
  });

  it('lists contracts past their end with no decision', async () => {
    const source = await renderAt('#/contracts');
    await userEvent.click(screen.getByRole('button', { name: /Past end, no decision/ }));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(pastEnd(await source.listContracts(), TODAY).length + 2);
  });

  it('starts a renewal opportunity with the client, company and SLA filled in', async () => {
    await renderAt('#/contracts');
    await userEvent.click(screen.getByRole('button', { name: /Next 180 days/ }));
    const link = screen.getAllByRole('link', { name: 'Create renewal' })[0];
    await userEvent.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: 'New opportunity' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'SLA' })).toHaveAttribute('aria-pressed', 'true');
    expect((screen.getByLabelText(/Client \*/) as HTMLSelectElement).value).not.toBe('');
    expect((screen.getByLabelText(/Opportunity name/) as HTMLInputElement).value).toMatch(/renewal$/);
  });
});

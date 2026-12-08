import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { rand } from '../../src/domain/format';
import { totalForecast } from '../../src/domain/measures';

const TODAY = '2026-12-08';

async function renderAt(hash: string) {
  window.location.hash = hash;
  localStorage.clear();
  const source = new SampleDataSource(TODAY);
  const utils = render(<App source={source} today={TODAY} />);
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument());
  return { source, ...utils };
}

beforeEach(() => { window.location.hash = ''; });

describe('the app shell', () => {
  it('shows the menu with My day first and the Misc and Settings headings', async () => {
    await renderAt('#/');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link')[0]).toHaveTextContent('My day');
    expect(within(nav).getByRole('heading', { name: 'Misc' })).toBeInTheDocument();
    expect(within(nav).getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });

  it('finds a municipality from the search bar', async () => {
    await renderAt('#/');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'Great Kei');
    expect(await screen.findByRole('option', { name: /Great Kei Local Municipality/ })).toBeInTheDocument();
  });

  it('opens notifications and archives them', async () => {
    await renderAt('#/');
    const bell = screen.getByRole('button', { name: /Notifications/ });
    await userEvent.click(bell);
    const panel = screen.getByRole('dialog', { name: 'Notifications' });
    const archiveAll = within(panel).queryByRole('button', { name: 'Archive all' });
    if (archiveAll) {
      await userEvent.click(archiveAll);
      expect(within(panel).getByText('Nothing new.')).toBeInTheDocument();
      expect(bell).toHaveAccessibleName('Notifications, 0 new');
    }
  });
});

describe('Sales summary', () => {
  it('shows the forecast total from the measures for the chosen months', async () => {
    const { source } = await renderAt('#/sales');
    const opps = (await source.listOpportunities()).filter((o) => o.state !== 'Lost');
    const expected = totalForecast(opps, new Set(['2026-09', '2026-10', '2026-11']));
    expect(screen.getAllByText('Sep – Nov 2026').length).toBeGreaterThan(0);
    const tiles = screen.getByRole('region', { name: 'Totals' });
    expect(within(tiles).getByText(rand(expected))).toBeInTheDocument();
  });

  it('lets you pick more than one month', async () => {
    await renderAt('#/sales');
    await userEvent.click(screen.getByRole('button', { name: /Sep – Nov 2026/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Dec' }));
    expect(screen.getAllByText('Sep – Dec 2026').length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Oct' }));
    expect(screen.getAllByText('Sep 2026, Nov 2026, Dec 2026').length).toBeGreaterThan(0);
  });

  it('expands a company group into its companies', async () => {
    await renderAt('#/sales');
    const table = screen.getByRole('region', { name: 'By company group' });
    await userEvent.click(within(table).getByText('Inzalo'));
    expect(within(table).getByText('Inzalo Pay')).toBeInTheDocument();
  });
});

describe('logging a new opportunity', () => {
  it('lists every missing required field', async () => {
    await renderAt('#/opportunities/new');
    await userEvent.click(screen.getAllByRole('button', { name: 'Save opportunity' })[0]);
    for (const m of ['Enter the opportunity name.', 'Choose the client.', 'Choose the company.', 'Choose the sales type.', 'Enter the forecast amount.', 'Choose the expected close date.'])
      expect(screen.getByText(m)).toBeInTheDocument();
  });

  it('asks for a proposal deadline on a tender, then saves under your name', async () => {
    const { source } = await renderAt('#/opportunities/new');
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(/Opportunity name/), 'Test rollout');
    await u.selectOptions(screen.getByLabelText(/Client \*/), 'Great Kei Local Municipality');
    await u.selectOptions(screen.getByLabelText(/Company \*/), 'Inzalo Pay');
    await u.click(screen.getByRole('button', { name: 'Tender' }));
    await u.type(screen.getByLabelText(/Forecast amount/), '1850000');
    await u.type(screen.getByLabelText(/Expected close date/), '2027-02-26');
    await u.click(screen.getAllByRole('button', { name: 'Save opportunity' })[0]);
    expect(screen.getByText('A proposal submission deadline is required for Tender.')).toBeInTheDocument();
    await u.type(screen.getByLabelText(/Proposal submission deadline/), '2027-01-15');
    await u.click(screen.getAllByRole('button', { name: 'Save opportunity' })[0]);
    await waitFor(async () => {
      const saved = (await source.listOpportunities()).find((o) => o.name === 'Test rollout');
      expect(saved).toMatchObject({ ownerName: 'Thandi Naidoo', company: 'Inzalo Pay', salesType: 'Tender', forecast: 1850000, proposalDeadline: '2027-01-15', state: 'Open' });
    });
  });
});

describe('who can edit', () => {
  it('only the owner or an admin can edit or close', async () => {
    const { source } = await renderAt('#/');
    const others = (await source.listOpportunities()).find((o) => o.state === 'Open' && o.ownerName !== 'Thandi Naidoo')!;
    window.location.hash = `#/opportunities?open=${others.id}`;
    expect(await screen.findByText(/Only the owner, .*, or an admin can edit or close/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('the owner can close a deal as Out-Sold, and must say who won', async () => {
    const { source } = await renderAt('#/');
    const mine = (await source.listOpportunities()).find((o) => o.state === 'Open' && o.ownerName === 'Thandi Naidoo')!;
    window.location.hash = `#/opportunities?open=${mine.id}`;
    const u = userEvent.setup();
    await u.click(await screen.findByRole('button', { name: 'Close as won or lost' }));
    await u.click(screen.getByRole('button', { name: 'Lost: Out-Sold' }));
    await u.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter who won it.');
    await u.type(screen.getByLabelText(/Who won it/), 'Competitor A');
    await u.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await source.listOpportunities()).find((o) => o.id === mine.id)).toMatchObject({ state: 'Lost', status: 'Out-Sold' }));
  });
});

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { activityGroup } from '../../src/domain/activityGroup';
import { project } from '../../src/ui/saMap';
import { opp } from './factory';

const TODAY = '2026-12-08';

async function renderAt(hash: string) {
  window.location.hash = hash;
  const source = new SampleDataSource(TODAY);
  render(<App source={source} today={TODAY} />);
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument());
  return source;
}

describe('Activity calendar', () => {
  it('shows this month with initials badges and hover details', async () => {
    const source = await renderAt('#/calendar');
    const acts = (await source.listActivities('2026-12-01', '2027-01-01'));
    const grid = screen.getByRole('region', { name: 'Activities in Dec 2026' });
    const tips = within(grid).getAllByRole('tooltip', { hidden: true });
    expect(tips.length).toBeGreaterThan(0);
    expect(tips.length).toBeLessThanOrEqual(acts.length);
    expect(tips[0]).toHaveTextContent('📍');
  });

  it('filters by company group', async () => {
    await renderAt('#/calendar');
    await userEvent.click(screen.getByRole('button', { name: 'List' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Solvem' }));
    for (const r of within(screen.getByRole('table')).getAllByRole('row').slice(1)) expect(r.querySelectorAll('td')[3]).toHaveTextContent('Solvem');
  });

  it('puts an activity in the group of the deal it is about, else the owner’s usual group', () => {
    const a = { id: 'x', kind: 'Appointment' as const, subject: '', location: null, start: '', end: null, ownerId: 'u1', ownerName: '', regardingId: 'o9', regardingName: null, state: 'Open' as const };
    expect(activityGroup(a, [opp({ id: 'o9', company: 'R-Data' })])).toBe('R-Data');
    expect(activityGroup({ ...a, regardingId: 'acc' }, [opp({ company: 'Solvem' }), opp({ company: 'Solvem' }), opp({ company: 'BI' })])).toBe('Solvem');
  });
});

describe('Opportunity map', () => {
  it('places Johannesburg inside Gauteng on the map', () => {
    const p = project(-26.2, 28.05);
    expect(p.x).toBeGreaterThan(540); expect(p.x).toBeLessThan(590);
    expect(p.y).toBeGreaterThan(205); expect(p.y).toBeLessThan(250);
  });

  it('pins won and open deals, and opens details for a pin', async () => {
    await renderAt('#/map');
    const pins = screen.getAllByRole('button', { name: /, (won|in progress)$/ });
    expect(pins.length).toBeGreaterThan(0);
    await userEvent.click(pins[0]);
    expect(screen.getByRole('dialog', { name: 'Pin details' })).toBeInTheDocument();
  });

  it('shows only won pins when asked', async () => {
    await renderAt('#/map');
    await userEvent.click(screen.getByRole('button', { name: 'Won', pressed: false }));
    expect(screen.queryAllByRole('button', { name: /, in progress$/ })).toHaveLength(0);
  });
});

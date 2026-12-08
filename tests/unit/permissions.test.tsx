import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { canEdit, hasAdminRole } from '../../src/domain/permissions';

const TODAY = '2026-12-08';

describe('Who can edit an opportunity', () => {
  it('lets the owner and admins edit, and nobody else', () => {
    expect(canEdit({ ownerId: 'u1' }, { id: 'u1', name: 'A' })).toBe(true);
    expect(canEdit({ ownerId: 'u2' }, { id: 'u1', name: 'A' })).toBe(false);
    expect(canEdit({ ownerId: 'u2' }, { id: 'u1', name: 'A', isAdmin: true })).toBe(true);
    expect(canEdit({ ownerId: 'u2' }, null)).toBe(false);
  });

  it('matches admin role names without regard to case', () => {
    expect(hasAdminRole(['Salesperson', 'crm admin'], ['CRM Admin'])).toBe(true);
    expect(hasAdminRole(['Salesperson'], ['CRM Admin'])).toBe(false);
    expect(hasAdminRole(['Salesperson'], [])).toBe(false);
  });

  it("opens the edit page of someone else's deal for an admin, but not for others", async () => {
    const plain = new SampleDataSource(TODAY);
    const other = (await plain.listOpportunities()).find((o) => o.ownerId !== 'u1' && o.state === 'Open')!;
    window.location.hash = `#/opportunities/${other.id}/edit`;
    const { unmount } = render(<App source={plain} today={TODAY} />);
    await waitFor(() => expect(screen.getByText(/or an admin can edit this opportunity/)).toBeInTheDocument());
    unmount();
    const admin = new SampleDataSource(TODAY, { id: 'u1', name: 'Thandi Naidoo', isAdmin: true });
    render(<App source={admin} today={TODAY} />);
    await waitFor(() => expect(screen.getByDisplayValue(other.name)).toBeInTheDocument());
  });
});

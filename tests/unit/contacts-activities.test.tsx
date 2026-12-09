import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { contactDraft, validateContact } from '../../src/domain/contacts';
import { validateEdit } from '../../src/domain/activityLog';

const TODAY = '2026-12-08';

async function renderAt(hash: string, source = new SampleDataSource(TODAY)) {
  window.location.hash = hash;
  render(<App source={source} today={TODAY} />);
  await waitFor(() => expect(screen.queryAllByText('Loading…')).toHaveLength(0));
  return source;
}

describe('contact rules', () => {
  it('needs a surname and an account, and checks email and phone', () => {
    expect(validateContact({ firstName: '', lastName: '', jobTitle: '', accountId: '', phone: 'abc', email: 'nope' })).toEqual({
      lastName: expect.any(String), accountId: expect.any(String), phone: expect.any(String), email: expect.any(String),
    });
    expect(validateContact({ firstName: 'A', lastName: 'B', jobTitle: '', accountId: 'x', phone: '+27 12 345 6789', email: 'a@b.co.za' })).toEqual({});
  });

  it('splits an old full name into first name and surname', () => {
    expect(contactDraft({ id: '1', fullName: 'Mary Anne Smith', jobTitle: null, accountId: 'a', phone: null, email: null })).toMatchObject({ firstName: 'Mary Anne', lastName: 'Smith' });
  });

  it('lets a call be edited without an end time', () => {
    expect(validateEdit({ subject: 'Call', date: '2026-12-01', endDate: '2026-12-01', group: 'Solvem', start: '09:00', end: '', location: '', note: '' }, 'Phone call')).toEqual({});
  });
});

describe('contacts', () => {
  it('adds a contact from a municipality page and edits it', async () => {
    const source = new SampleDataSource(TODAY);
    const account = (await source.listAccounts())[0];
    await renderAt(`#/accounts/${account.id}`, source);
    await userEvent.click(screen.getByRole('button', { name: '+ Add contact' }));
    const sheet = screen.getByRole('dialog', { name: 'New contact' });
    expect(within(sheet).getByRole('combobox', { name: /Municipality or account/ })).toHaveValue(account.id);
    await userEvent.type(within(sheet).getByRole('textbox', { name: 'First name' }), 'Sipho');
    await userEvent.type(within(sheet).getByRole('textbox', { name: 'Surname' }), 'Khumalo');
    await userEvent.type(within(sheet).getByRole('textbox', { name: 'Job title' }), 'Revenue Manager');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Add contact' }));
    expect(await screen.findByText('Sipho Khumalo')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Contact saved.');

    await userEvent.click(screen.getByRole('button', { name: 'Edit Sipho Khumalo' }));
    const edit = screen.getByRole('dialog', { name: 'Edit contact' });
    const title = within(edit).getByRole('textbox', { name: 'Job title' });
    await userEvent.clear(title);
    await userEvent.type(title, 'Chief Financial Officer');
    await userEvent.click(within(edit).getByRole('button', { name: 'Save changes' }));
    await waitFor(async () => expect((await source.listContacts()).find((c) => c.fullName === 'Sipho Khumalo')?.jobTitle).toBe('Chief Financial Officer'));
  });

  it('offers New contact and Edit on Accounts and contacts', async () => {
    await renderAt('#/accounts');
    await userEvent.click(screen.getByRole('button', { name: 'New contact' }));
    const sheet = screen.getByRole('dialog', { name: 'New contact' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Add contact' }));
    expect(within(sheet).getByText('Enter the surname.')).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.getAllByRole('button', { name: /^Edit / }).length).toBeGreaterThan(0);
  });
});

describe('activities', () => {
  it('lets the owner edit and delete an activity from the calendar list', async () => {
    const source = new SampleDataSource(TODAY);
    const mine = (await source.listActivities('2026-12-01', '2027-01-01')).find((a) => a.ownerId === 'u1');
    expect(mine).toBeTruthy();
    await renderAt('#/calendar', source);
    await userEvent.click(screen.getByRole('button', { name: 'List' }));
    const row = screen.getAllByRole('row').find((r) => r.textContent?.includes(mine!.subject) && r.textContent.includes('Thandi Naidoo') && r.textContent.includes(mine!.start.slice(0, 10)))!;
    await userEvent.click(row);
    let sheet = screen.getByRole('dialog', { name: 'Activity' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Edit' }));
    sheet = screen.getByRole('dialog', { name: 'Edit activity' });
    const subject = within(sheet).getByRole('textbox', { name: 'What it is about' });
    await userEvent.clear(subject);
    await userEvent.type(subject, 'Budget meeting');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save changes' }));
    await waitFor(async () => expect((await source.listActivities('2026-12-01', '2027-01-01')).find((a) => a.id === mine!.id)?.subject).toBe('Budget meeting'));
    expect(screen.getByRole('status')).toHaveTextContent('Activity saved.');

    await userEvent.click(screen.getAllByRole('row').find((r) => r.textContent?.includes('Budget meeting'))!);
    sheet = screen.getByRole('dialog', { name: 'Activity' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Yes, delete it' }));
    await waitFor(async () => expect((await source.listActivities('2026-12-01', '2027-01-01')).some((a) => a.id === mine!.id)).toBe(false));
  });

  it('shows someone else\'s activity without Edit or Delete', async () => {
    const source = new SampleDataSource(TODAY);
    const other = (await source.listActivities('2026-12-01', '2027-01-01')).find((a) => a.ownerId !== 'u1')!;
    await renderAt('#/calendar', source);
    await userEvent.click(screen.getByRole('button', { name: 'List' }));
    await userEvent.click(screen.getAllByRole('row').find((r) => r.textContent?.includes(other.subject) && r.textContent.includes(other.ownerName) && r.textContent.includes(other.start.slice(0, 10)))!);
    const sheet = screen.getByRole('dialog', { name: 'Activity' });
    expect(within(sheet).queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(within(sheet).getByText(/or an admin can change or delete/)).toBeInTheDocument();
  });

  it('shows activities logged against a municipality\'s deals in its history', async () => {
    const source = new SampleDataSource(TODAY);
    const deal = (await source.listOpportunities()).find((o) => o.state === 'Open')!;
    await source.logActivity({ kind: 'Call', accountId: deal.clientId!, opportunityId: deal.id, note: 'Spoke to the CFO', followUp: null });
    await renderAt(`#/accounts/${deal.clientId}`, source);
    expect(screen.getByRole('button', { name: new RegExp(`Phone call · Thandi Naidoo · ${deal.name}`) })).toBeInTheDocument();
  });
});

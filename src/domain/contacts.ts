import type { Contact } from './types';

export interface ContactDraft {
  firstName: string;
  lastName: string;
  jobTitle: string;
  accountId: string;
  phone: string;
  email: string;
}

export function emptyContact(accountId = ''): ContactDraft {
  return { firstName: '', lastName: '', jobTitle: '', accountId, phone: '', email: '' };
}

/** The form's starting values for an existing contact. Older records may only have a full name. */
export function contactDraft(c: Contact): ContactDraft {
  let first = c.firstName ?? '', last = c.lastName ?? '';
  if (!first && !last) {
    const parts = c.fullName.trim().split(/\s+/);
    last = parts.length > 1 ? parts.pop()! : parts[0] ?? '';
    first = parts.length ? parts.join(' ') : '';
  }
  return { firstName: first, lastName: last, jobTitle: c.jobTitle ?? '', accountId: c.accountId ?? '', phone: c.phone ?? '', email: c.email ?? '' };
}

export function validateContact(d: ContactDraft): Partial<Record<keyof ContactDraft, string>> {
  const e: Partial<Record<keyof ContactDraft, string>> = {};
  if (!d.lastName.trim()) e.lastName = 'Enter the surname.';
  if (!d.accountId) e.accountId = 'Choose the municipality or account.';
  if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = 'That email address does not look right.';
  if (d.phone.trim() && !/^[+\d][\d\s()-]{5,}$/.test(d.phone.trim())) e.phone = 'Use digits only, for example 012 345 6789.';
  return e;
}

export const fullNameOf = (d: ContactDraft) => [d.firstName.trim(), d.lastName.trim()].filter(Boolean).join(' ');

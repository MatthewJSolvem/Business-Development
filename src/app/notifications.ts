import { daysBetween } from '../domain/dates';
import { dataIssues, overdueOpportunities } from '../domain/measures';
import { currentReminder } from '../domain/contracts';
import type { Contract, Opportunity } from '../domain/types';

export interface Notice { id: string; title: string; text: string; link: string; date: string }

/**
 * Notices the platform can work out from the data it already has, for the signed-in owner.
 * Scheduled reminders (contracts, changes made in Dynamics) will come from a scheduled job later.
 */
export function noticesFor(ownerId: string, opps: Opportunity[], today: string, contracts: Contract[] = []): Notice[] {
  const mine = opps.filter((o) => o.ownerId === ownerId);
  const out: Notice[] = [];
  for (const o of overdueOpportunities(mine, today)) {
    out.push({ id: `overdue:${o.id}:${o.expectedCloseDate}`, title: 'Follow-up overdue', text: `${o.name}, ${daysBetween(o.expectedCloseDate!, today)} days past its expected close date`, link: '/overdue', date: today });
  }
  for (const o of mine) {
    if (o.state === 'Open' && o.proposalDeadline && o.proposalDeadline >= today && daysBetween(today, o.proposalDeadline) <= 7) {
      out.push({ id: `deadline:${o.id}:${o.proposalDeadline}`, title: 'Proposal deadline soon', text: `${o.name} is due ${o.proposalDeadline}`, link: `/opportunities`, date: today });
    }
  }
  const missing = dataIssues(mine, today).filter((d) => d.issues.some((i) => i !== 'Late and not closed'));
  if (missing.length) out.push({ id: `missing:${today}:${missing.length}`, title: 'Missing data', text: `${missing.length} of your open deals are missing a forecast, close date or sales type`, link: '/data-quality', date: today });
  for (const c of contracts) {
    if (c.ownerId !== ownerId) continue;
    const text = currentReminder(c, today);
    if (text) out.push({ id: `contract:${c.id}:${text}`, title: 'Contract renewal', text, link: '/contracts', date: today });
  }
  return out;
}

const KEY = 'crm.archivedNotices';
export function archivedIds(storage: Storage = localStorage): Set<string> {
  try { return new Set(JSON.parse(storage.getItem(KEY) ?? '[]')); } catch { return new Set(); }
}
export function archive(ids: string[], storage: Storage = localStorage) {
  const s = archivedIds(storage);
  ids.forEach((i) => s.add(i));
  storage.setItem(KEY, JSON.stringify([...s].slice(-500)));
}

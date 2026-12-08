import { addDays } from './dates';
import { groupOf } from './groups';
import type { Account, Activity, CompanyGroup, Contract, IsoDate, Opportunity } from './types';

export type Relationship = 'Client' | 'Prospect' | 'Not contacted';

export interface AccountSummary {
  account: Account;
  servedBy: CompanyGroup[];
  relationship: Relationship;
  openDeals: number;
  openForecast: number;
  lastContact: IsoDate | null;
  owner: string | null;
}

/**
 * A client is served by a group if that group won a deal there in the last three years or holds a live contract.
 * Proposed rule, to confirm: Prospect = an open deal or any activity in the last year; otherwise Not contacted.
 */
export function summariseAccounts(accounts: Account[], opps: Opportunity[], contracts: Contract[], activities: Activity[], today: IsoDate): AccountSummary[] {
  const since = addDays(today, -3 * 365), yearAgo = addDays(today, -365);
  return accounts.map((account) => {
    const mine = opps.filter((o) => o.clientId === account.id);
    const groups = new Set<CompanyGroup>();
    for (const o of mine) if (o.status === 'Won' && (o.actualCloseDate ?? '') >= since) { const g = groupOf(o.company); if (g) groups.add(g); }
    for (const c of contracts) if (c.clientId === account.id && c.status !== 'Not renewed' && c.status !== 'Expired') { const g = groupOf(c.company); if (g) groups.add(g); }
    const open = mine.filter((o) => o.state === 'Open');
    const touches = activities.filter((a) => a.regardingId === account.id && a.start.slice(0, 10) <= today).map((a) => a.start.slice(0, 10)).sort();
    const lastContact = touches.pop() ?? null;
    const relationship: Relationship = groups.size ? 'Client' : open.length || (lastContact && lastContact >= yearAgo) ? 'Prospect' : 'Not contacted';
    const latest = [...mine].sort((a, b) => (a.createdOn < b.createdOn ? 1 : -1))[0];
    return {
      account, servedBy: [...groups].sort(), relationship, openDeals: open.length,
      openForecast: open.reduce((t, o) => t + (o.forecast ?? 0), 0), lastContact, owner: latest?.ownerName ?? null,
    };
  });
}

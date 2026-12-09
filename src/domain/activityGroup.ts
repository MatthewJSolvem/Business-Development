import { groupOf } from './groups';
import type { Activity, CompanyGroup, Opportunity } from './types';

/**
 * Which company group an activity belongs to: the company chosen when it was logged, else the group of the opportunity it is about, otherwise the group the owner
 * sells for most often. Proposed rule, to confirm once real activities are linked.
 */
export function activityGroup(a: Activity, opps: Opportunity[]): CompanyGroup | null {
  if (a.company) return a.company;
  const direct = opps.find((o) => o.id === a.regardingId);
  if (direct) return groupOf(direct.company);
  const tally = new Map<CompanyGroup, number>();
  for (const o of opps) if (o.ownerId === a.ownerId) { const g = groupOf(o.company); if (g) tally.set(g, (tally.get(g) ?? 0) + 1); }
  return [...tally.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
}

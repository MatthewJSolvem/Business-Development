import { GROUPS, GROUP_COLOURS, groupOf } from '../domain/groups';
import type { CompanyGroup, Opportunity } from '../domain/types';

/** The group someone sells for most often, as a starting choice. Null when they own no deals. */
export function usualGroup(ownerId: string | undefined, opps: Opportunity[]): CompanyGroup | null {
  const tally = new Map<CompanyGroup, number>();
  for (const o of opps) if (o.ownerId === ownerId) { const g = groupOf(o.company); if (g) tally.set(g, (tally.get(g) ?? 0) + 1); }
  return [...tally.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
}

/** The deal's group when a deal is picked; otherwise keeps what was chosen. */
export function groupForDeal(opportunityId: string | null, opps: Opportunity[], current: CompanyGroup | null | undefined): CompanyGroup | null {
  const deal = opportunityId ? opps.find((o) => o.id === opportunityId) : null;
  return (deal && groupOf(deal.company)) || current || null;
}

/** Inzalo, R-Data or Solvem, as three buttons in the company colours. */
export function CompanyPicker({ value, onChange, error }: { value: CompanyGroup | null | undefined; onChange: (g: CompanyGroup) => void; error?: string }) {
  return (
    <div className="field">
      <span>Company</span>
      <div role="group" aria-label="Company" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
        {GROUPS.map((g) => (
          <button key={g} type="button" className={value === g ? 'chip on' : 'chip'} aria-pressed={value === g} onClick={() => onChange(g)}
            style={{ display: 'inline-flex', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
            <span aria-hidden style={{ width: 10, height: 10, borderRadius: 99, background: GROUP_COLOURS[g], boxShadow: value === g ? '0 0 0 2px #fff' : undefined }} />{g}
          </button>
        ))}
      </div>
      {error && <span className="err">{error}</span>}
    </div>
  );
}

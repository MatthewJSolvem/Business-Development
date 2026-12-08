import { GROUPS } from '../domain/groups';
import type { CompanyGroup } from '../domain/types';

export type GroupChoice = CompanyGroup | 'All';

export function GroupSelect({ value, onChange }: { value: GroupChoice; onChange: (g: GroupChoice) => void }) {
  return (
    <label className="field">Company group
      <select value={value} onChange={(e) => onChange(e.target.value as GroupChoice)}>
        <option value="All">All groups</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}
      </select>
    </label>
  );
}

export function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="field" role="group" aria-label={label}>{label}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {options.map((o) => <button key={o} type="button" className={o === value ? 'chip on' : 'chip'} aria-pressed={o === value} onClick={() => onChange(o)}>{o}</button>)}
      </div>
    </div>
  );
}

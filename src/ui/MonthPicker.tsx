import { useEffect, useRef, useState } from 'react';
import { usePeriod } from '../app/period';
import { fiscalYearOf, monthKey, monthKeyOf, monthsOfFiscalYear, periodLabel, previousMonth } from '../domain/dates';

const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Pick one or more months. Presets cover the common cases; the financial year starts in March.
 * A screen that may show every month passes `anyMonth` and `onAnyMonth`; the picker then offers "Any month".
 */
export function MonthPicker({ today, anyMonth, onAnyMonth }: { today: string; anyMonth?: boolean; onAnyMonth?: (any: boolean) => void }) {
  const { months, set, toggle } = usePeriod();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const box = useRef<HTMLDivElement>(null);
  const thisMonth = monthKey(today);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const last3 = [previousMonth(previousMonth(previousMonth(thisMonth))), previousMonth(previousMonth(thisMonth)), previousMonth(thisMonth)];
  const ytd = monthsOfFiscalYear(fiscalYearOf(today)).filter((m) => m <= thisMonth);
  const any = !!onAnyMonth && !!anyMonth;
  const pick = (m: string[]) => { onAnyMonth?.(false); set(m); };
  const presets: [string, string[]][] = [['This month', [thisMonth]], ['Last month', [previousMonth(thisMonth)]], ['Last 3 months', last3], ['Year to date', ytd]];

  return (
    <div ref={box} className="field" style={{ position: 'relative' }}>
      <span>Months</span>
      <button className="chip" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} style={{ minWidth: 220, textAlign: 'left', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <span>{any ? 'Any month' : periodLabel(months)}</span><span aria-hidden>▾</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Choose months" className="card popover">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
            {onAnyMonth && <button className={any ? 'chip on' : 'chip'} aria-pressed={any} onClick={() => onAnyMonth(true)}>Any month</button>}
            {presets.map(([label, m]) => <button key={label} className="chip" onClick={() => pick(m)}>{label}</button>)}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <button className="chip" aria-label="Previous year" onClick={() => setYear(year - 1)}>‹</button>
            <strong>{year}</strong>
            <button className="chip" aria-label="Next year" onClick={() => setYear(year + 1)}>›</button>
          </div>
          <div className="months">
            {NAMES.map((n, i) => {
              const k = monthKeyOf(year, i + 1), on = !any && months.includes(k);
              return <button key={k} className={on ? 'chip on' : 'chip'} aria-pressed={on} onClick={() => (any ? pick([k]) : toggle(k))}>{n}</button>;
            })}
          </div>
          <p className="lbl" style={{ margin: '10px 0 0' }}>{any ? 'Showing every month. Click a month or a preset to narrow the list.' : <>Click months to add or remove them. {months.length} selected.</>}</p>
        </div>
      )}
    </div>
  );
}

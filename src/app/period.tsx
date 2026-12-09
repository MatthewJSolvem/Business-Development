import { useSticky } from './sticky';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { monthKey, previousMonth, type MonthKey } from '../domain/dates';

interface PeriodState {
  months: MonthKey[];
  set: (m: MonthKey[]) => void;
  toggle: (m: MonthKey) => void;
  monthSet: ReadonlySet<MonthKey>;
}

const Ctx = createContext<PeriodState | null>(null);

/** The months picked in the month picker, shared by every screen. Several months can be picked at once. */
export function PeriodProvider({ today, children }: { today: string; children: ReactNode }) {
  const thisMonth = monthKey(today);
  const a = previousMonth(thisMonth), b = previousMonth(a), c = previousMonth(b);
  const [months, setMonths] = useSticky<MonthKey[]>('months', [c, b, a]);
  const value = useMemo<PeriodState>(() => ({
    months,
    set: (m) => setMonths([...new Set(m)].sort()),
    toggle: (m) => setMonths((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m].sort())),
    monthSet: new Set(months),
  }), [months]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePeriod(): PeriodState {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePeriod must be used inside PeriodProvider');
  return v;
}

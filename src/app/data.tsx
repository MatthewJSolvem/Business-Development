import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DataSource } from '../data/DataSource';
import type { Account, Opportunity, Person } from '../domain/types';
import { todayInSouthAfrica } from '../domain/dates';

interface DataState {
  source: DataSource;
  me: Person | null;
  opportunities: Opportunity[];
  accounts: Account[];
  loading: boolean;
  error: string | null;
  today: string;
  reload: () => Promise<void>;
}

const Ctx = createContext<DataState | null>(null);

export function DataProvider({ source, today = todayInSouthAfrica(), children }: { source: DataSource; today?: string; children: ReactNode }) {
  const [me, setMe] = useState<Person | null>(null);
  const [opportunities, setOpps] = useState<Opportunity[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, o, a] = await Promise.all([source.currentUser(), source.listOpportunities(), source.listAccounts()]);
      setMe(u); setOpps(o); setAccounts(a);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [source]);

  useEffect(() => { void reload(); }, [reload]);

  const value = useMemo(() => ({ source, me, opportunities, accounts, loading, error, today, reload }), [source, me, opportunities, accounts, loading, error, today, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData must be used inside DataProvider');
  return v;
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DataSource } from '../data/DataSource';
import type { Account, Activity, Contact, Contract, Opportunity, Person } from '../domain/types';
import { addDays, todayInSouthAfrica } from '../domain/dates';

interface DataState {
  source: DataSource;
  me: Person | null;
  opportunities: Opportunity[];
  accounts: Account[];
  contacts: Contact[];
  contracts: Contract[];
  /** Activities from a year ago to two months ahead. */
  activities: Activity[];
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
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, o, a, c, k, act] = await Promise.all([
        source.currentUser(), source.listOpportunities(), source.listAccounts(), source.listContacts(), source.listContracts(),
        source.listActivities(addDays(today, -365), addDays(today, 62)),
      ]);
      setMe(u); setOpps(o); setAccounts(a); setContacts(c); setContracts(k); setActivities(act);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [source, today]);

  useEffect(() => { void reload(); }, [reload]);

  const value = useMemo(() => ({ source, me, opportunities, accounts, contacts, contracts, activities, loading, error, today, reload }), [source, me, opportunities, accounts, contacts, contracts, activities, loading, error, today, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData must be used inside DataProvider');
  return v;
}

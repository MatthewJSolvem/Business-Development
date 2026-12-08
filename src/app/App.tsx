import { HashRouter, Route, Routes } from 'react-router-dom';
import type { DataSource } from '../data/DataSource';
import { todayInSouthAfrica } from '../domain/dates';
import { ComingNext } from '../pages/ComingNext';
import { Closed } from '../pages/Closed';
import { DataQuality } from '../pages/DataQuality';
import { Managers } from '../pages/Managers';
import { MyDay } from '../pages/MyDay';
import { Overdue } from '../pages/Overdue';
import { Opportunities } from '../pages/Opportunities';
import { OpportunityForm } from '../pages/OpportunityForm';
import { SalesSummary } from '../pages/SalesSummary';
import { Trends } from '../pages/Trends';
import { Layout } from '../ui/Layout';
import { DataProvider } from './data';
import { PeriodProvider } from './period';

const LATER: [string, string][] = [
  ['/calendar', 'Activity calendar'], ['/map', 'Opportunity map'],
  ['/cold-calling', 'Leads and cold calling'], ['/contracts', 'Contracts and renewals'], ['/accounts', 'Accounts and contacts'],
  ['/accounts/:id', 'Municipality'], ['/admin', 'Administration'],
];

export function App({ source, today = todayInSouthAfrica() }: { source: DataSource; today?: string }) {
  return (
    <DataProvider source={source} today={today}>
      <PeriodProvider today={today}>
        <HashRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<MyDay />} />
              <Route path="/sales" element={<SalesSummary />} />
              <Route path="/opportunities" element={<Opportunities />} />
              <Route path="/trends" element={<Trends />} />
              <Route path="/managers" element={<Managers />} />
              <Route path="/overdue" element={<Overdue />} />
              <Route path="/closed" element={<Closed />} />
              <Route path="/data-quality" element={<DataQuality />} />
              <Route path="/opportunities/new" element={<OpportunityForm />} />
              <Route path="/opportunities/:id/edit" element={<OpportunityForm />} />
              {LATER.map(([p, t]) => <Route key={p} path={p} element={<ComingNext title={t} />} />)}
              <Route path="*" element={<ComingNext title="Page not found" />} />
            </Routes>
          </Layout>
        </HashRouter>
      </PeriodProvider>
    </DataProvider>
  );
}

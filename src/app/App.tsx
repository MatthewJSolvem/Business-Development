import { HashRouter, Route, Routes } from 'react-router-dom';
import type { DataSource } from '../data/DataSource';
import { todayInSouthAfrica } from '../domain/dates';
import { ComingNext } from '../pages/ComingNext';
import { MyDay } from '../pages/MyDay';
import { Opportunities } from '../pages/Opportunities';
import { OpportunityForm } from '../pages/OpportunityForm';
import { SalesSummary } from '../pages/SalesSummary';
import { Layout } from '../ui/Layout';
import { DataProvider } from './data';
import { PeriodProvider } from './period';

const LATER: [string, string][] = [
  ['/trends', 'Trends'], ['/managers', 'Manager performance'], ['/calendar', 'Activity calendar'], ['/map', 'Opportunity map'],
  ['/cold-calling', 'Leads and cold calling'], ['/overdue', 'Overdue follow-ups'], ['/closed', 'Closed opportunities'],
  ['/contracts', 'Contracts and renewals'], ['/data-quality', 'Data quality'], ['/accounts', 'Accounts and contacts'],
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

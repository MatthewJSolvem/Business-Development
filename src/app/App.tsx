import { HashRouter, Route, Routes } from 'react-router-dom';
import type { DataSource } from '../data/DataSource';
import { todayInSouthAfrica } from '../domain/dates';
import { ComingNext } from '../pages/ComingNext';
import { Accounts } from '../pages/Accounts';
import { Admin } from '../pages/Admin';
import { Calendar } from '../pages/Calendar';
import { Closed } from '../pages/Closed';
import { ColdCalling } from '../pages/ColdCalling';
import { Contracts } from '../pages/Contracts';
import { DataQuality } from '../pages/DataQuality';
import { Managers } from '../pages/Managers';
import { MapPage } from '../pages/MapPage';
import { Municipality } from '../pages/Municipality';
import { MyDay } from '../pages/MyDay';
import { Overdue } from '../pages/Overdue';
import { Opportunities } from '../pages/Opportunities';
import { OpportunityForm } from '../pages/OpportunityForm';
import { SalesSummary } from '../pages/SalesSummary';
import { Trends } from '../pages/Trends';
import { Layout } from '../ui/Layout';
import { DataProvider } from './data';
import { PeriodProvider } from './period';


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
              <Route path="/contracts" element={<Contracts />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/accounts" element={<Accounts />} />
              <Route path="/accounts/:id" element={<Municipality />} />
              <Route path="/opportunities/new" element={<OpportunityForm />} />
              <Route path="/opportunities/:id/edit" element={<OpportunityForm />} />
              <Route path="/cold-calling" element={<ColdCalling />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="*" element={<ComingNext title="Page not found" />} />
            </Routes>
          </Layout>
        </HashRouter>
      </PeriodProvider>
    </DataProvider>
  );
}

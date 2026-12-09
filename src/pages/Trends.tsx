import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';

import { useData } from '../app/data';
import { usePeriod } from '../app/period';
import { monthKey, monthLabel, periodLabel } from '../domain/dates';
import { groupOf } from '../domain/groups';
import { achievement, closeTiming, earlyCloseImpact, overdueOpportunities, overdueRevenue, slaRenewalRate, tenderConversion, totalActual, totalForecast } from '../domain/measures';
import { MonthPicker } from '../ui/MonthPicker';
import { AchievementPill, Gauge, Money, PageHead, Tile } from '../ui/bits';
import { GroupSelect, type GroupChoice } from '../ui/filters';

export function Trends() {
  const { opportunities, today } = useData();
  const { months, monthSet } = usePeriod();
  const [group, setGroup] = useSticky<GroupChoice>('group', 'All');
  const inGroup = opportunities.filter((o) => group === 'All' || groupOf(o.company) === group);
  const base = inGroup.filter((o) => o.state !== 'Lost');

  const rows = months.map((m) => {
    const one = new Set([m]);
    return { m, forecast: totalForecast(base, one), actual: totalActual(base, one) };
  });
  const max = Math.max(1, ...rows.flatMap((r) => [r.forecast, r.actual])) * 1.15;
  const tf = rows.reduce((t, r) => t + r.forecast, 0), ta = rows.reduce((t, r) => t + r.actual, 0);

  const closed = inGroup.filter((o) => o.actualCloseDate && monthSet.has(monthKey(o.actualCloseDate)));
  const timing = { Early: 0, 'On time': 0, Late: 0 } as Record<string, number>;
  for (const o of closed) { const t = closeTiming(o, today); if (t && t in timing) timing[t]++; }
  const overdue = overdueOpportunities(inGroup, today);

  return (
    <>
      <PageHead title="Trends" right={<span className="period">{periodLabel(months)}</span>} />
      <div className="filters"><MonthPicker today={today} /><GroupSelect value={group} onChange={setGroup} /></div>
      <section className="card" aria-label="Forecast and actual by month" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div><h2>Forecast and actual by month</h2><div className="lbl">Values in R millions</div></div>
          <span className="lbl"><span style={{ color: '#1D4ED8' }}>■</span> Actual <span style={{ color: '#93C5FD', marginLeft: 8 }}>■</span> Forecast</span>
        </div>
        <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end', height: 260, borderBottom: '1px solid #CBD5E1', padding: '0 8px' }}>
          {rows.map((r) => (
            <div key={r.m} style={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 6 }}>
              {([['Actual', r.actual, '#1D4ED8'], ['Forecast', r.forecast, '#93C5FD']] as const).map(([k, v, c]) => (
                <div key={k} title={`${monthLabel(r.m)} ${k.toLowerCase()}: R ${(v / 1e6).toFixed(2)}M`} style={{ width: '42%', maxWidth: 36, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 600, lineHeight: 1 }}>{(v / 1e6).toFixed(1)}</span>
                  <div style={{ width: '100%', height: `${(v / max) * 100}%`, background: c, borderRadius: '3px 3px 0 0' }} />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 24, padding: '0 8px' }}>{rows.map((r) => <span key={r.m} style={{ flex: 1, textAlign: 'center' }} className="lbl">{monthLabel(r.m)}</span>)}</div>
      </section>
      <section className="card flush">
        <Table>
          <thead><tr><th>Month</th><th className="num">Forecast</th><th className="num">Actual</th><th className="num">Variance</th><th className="num">Achievement</th></tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.m}><td>{monthLabel(r.m)}</td><td className="num"><Money value={r.forecast} /></td><td className="num"><Money value={r.actual} /></td><td className="num"><Money value={r.actual - r.forecast} signed /></td><td className="num"><AchievementPill ratio={achievement(r.actual, r.forecast)} /></td></tr>)}
            <tr className="total"><td>Total</td><td className="num"><Money value={tf} /></td><td className="num"><Money value={ta} /></td><td className="num"><Money value={ta - tf} signed /></td><td className="num"><AchievementPill ratio={achievement(ta, tf)} /></td></tr>
          </tbody>
        </Table>
      </section>
      <section className="tiles">
        <Tile label="Overdue revenue" value={<span className="neg"><Money value={overdueRevenue(inGroup, today)} /></span>} sub={`${overdue.length} open deals past their expected close date`} />
        <Tile label="Early close impact" value={<Money value={earlyCloseImpact(inGroup, monthSet, today)} />} sub="Actual from deals that closed early" />
        <Tile label="Close timing" value={<span style={{ fontSize: 18 }}>{timing.Early} early · {timing['On time']} on time · {timing.Late} late</span>} sub="Deals closed in the chosen months" />
      </section>
      <section className="row">
        <Gauge label="Tender conversion" ratio={tenderConversion(closed)} detail="Won ÷ (won + Out-Sold), tenders closed in these months" />
        <Gauge label="SLA renewal" ratio={slaRenewalRate(closed)} detail="Won ÷ (won + Out-Sold), SLAs closed in these months" />
      </section>
    </>
  );
}

import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';
import { Fragment, useMemo, useState } from 'react';
import { useData } from '../app/data';
import { usePeriod } from '../app/period';
import { SALES_TYPES } from '../domain/choices';
import { monthKey, periodLabel } from '../domain/dates';
import { randShort } from '../domain/format';
import { GROUPS, groupOf } from '../domain/groups';
import { achievement, slaRenewalRate, tenderConversion, totalActual, totalForecast } from '../domain/measures';
import type { Company, CompanyGroup, Opportunity } from '../domain/types';
import { MonthPicker } from '../ui/MonthPicker';
import { AchievementPill, Gauge, Money, PageHead, Tile, AchievementBand, AchievementValue } from '../ui/bits';

interface Line { forecast: number; actual: number }
const line = (opps: Opportunity[], m: ReadonlySet<string>): Line => ({ forecast: totalForecast(opps, m), actual: totalActual(opps, m) });

export function SalesSummary() {
  const { opportunities, today } = useData();
  const { months, monthSet } = usePeriod();
  const [group, setGroup] = useSticky<CompanyGroup | 'All'>('group', 'All');
  const [open, setOpen] = useState<Set<CompanyGroup>>(new Set());

  // Like the Power BI overview, Lost deals (Out-Sold and Canceled) are left out of these totals.
  const base = useMemo(() => opportunities.filter((o) => o.state !== 'Lost' && (group === 'All' || groupOf(o.company) === group)), [opportunities, group]);
  const total = line(base, monthSet);
  const ratio = achievement(total.actual, total.forecast);

  const groups = (group === 'All' ? GROUPS : [group]).map((g) => {
    const inG = base.filter((o) => groupOf(o.company) === g);
    const companies = [...new Set(inG.map((o) => o.company as Company))].sort().map((c) => ({ c, ...line(inG.filter((o) => o.company === c), monthSet) }));
    return { g, ...line(inG, monthSet), companies };
  });

  const types = SALES_TYPES.map((t) => ({ t, ...line(base.filter((o) => o.salesType === t), monthSet) }));
  const max = Math.max(1, ...types.flatMap((t) => [t.forecast, t.actual]));

  // Rates use deals closed in the chosen months, all statuses (Canceled is ignored inside the measure).
  const closedInPeriod = opportunities.filter((o) => o.actualCloseDate && monthSet.has(monthKey(o.actualCloseDate)) && (group === 'All' || groupOf(o.company) === group));
  const tender = tenderConversion(closedInPeriod), sla = slaRenewalRate(closedInPeriod);
  const n = (t: string) => closedInPeriod.filter((o) => o.salesType === t && (o.status === 'Won' || o.status === 'Out-Sold')).length;

  const toggle = (g: CompanyGroup) => setOpen((s) => { const x = new Set(s); if (x.has(g)) x.delete(g); else x.add(g); return x; });

  return (
    <>
      <PageHead title="Sales summary" right={<span className="period">{periodLabel(months)}</span>} />
      <div className="filters">
        <MonthPicker today={today} />
        <label className="field">Company group
          <select value={group} onChange={(e) => setGroup(e.target.value as CompanyGroup | 'All')}>
            <option value="All">All groups</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}
          </select>
        </label>
      </div>
      <section className="tiles" aria-label="Totals">
        <Tile label="Total forecast" value={<Money value={total.forecast} />} sub="By expected close month" />
        <Tile label="Total actual" value={<Money value={total.actual} />} sub="By actual close month" />
        <Tile label="Variance" value={<Money value={total.actual - total.forecast} signed />} sub="Actual minus forecast" />
        <Tile label="Achievement" value={<AchievementValue ratio={ratio} />} sub={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><AchievementBand ratio={ratio} />Actual ÷ forecast</span>} />
      </section>
      <section className="card flush" aria-label="By company group">
        <div className="card-head"><h2>By company group</h2><span className="lbl">Click a group to see its companies</span></div>
        <div style={{ overflowX: 'auto' }}>
          <Table>
            <thead><tr><th>Company group</th><th className="num">Forecast</th><th className="num">Actual</th><th className="num">Variance</th><th className="num">Achievement</th></tr></thead>
            <tbody>
              {groups.map((g) => (
                <Fragment key={g.g}>
                  <tr className="click" onClick={() => toggle(g.g)} aria-expanded={open.has(g.g)}>
                    <td style={{ fontWeight: 600 }}><span aria-hidden>{open.has(g.g) ? '▾' : '▸'} </span>{g.g}</td>
                    <td className="num"><Money value={g.forecast} /></td><td className="num"><Money value={g.actual} /></td>
                    <td className="num"><Money value={g.actual - g.forecast} signed /></td><td className="num"><AchievementPill ratio={achievement(g.actual, g.forecast)} /></td>
                  </tr>
                  {open.has(g.g) && g.companies.map((c) => (
                    <tr key={c.c}>
                      <td style={{ paddingLeft: 36 }}>{c.c}</td>
                      <td className="num"><Money value={c.forecast} /></td><td className="num"><Money value={c.actual} /></td>
                      <td className="num"><Money value={c.actual - c.forecast} signed /></td><td className="num"><AchievementPill ratio={achievement(c.actual, c.forecast)} /></td>
                    </tr>
                  ))}
                </Fragment>
              ))}
              <tr className="total"><td>Total</td><td className="num"><Money value={total.forecast} /></td><td className="num"><Money value={total.actual} /></td>
                <td className="num"><Money value={total.actual - total.forecast} signed /></td><td className="num"><AchievementPill ratio={ratio} /></td></tr>
            </tbody>
          </Table>
        </div>
      </section>
      <section className="row">
        <div className="card" style={{ flex: '2 1 480px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <h2>Actual and forecast by sales type</h2>
            <span className="lbl"><span style={{ color: '#1D4ED8' }}>■</span> Actual <span style={{ color: '#93C5FD', marginLeft: 8 }}>■</span> Forecast</span>
          </div>
          {types.map((t) => (
            <div key={t.t} style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: 10, alignItems: 'center' }}>
              <span>{t.t}</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {[['Actual', t.actual, '#1D4ED8'], ['Forecast', t.forecast, '#93C5FD']].map(([k, v, c]) => (
                  <div key={k as string} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div aria-hidden style={{ height: 12, width: `${((v as number) / max) * 85}%`, background: c as string, borderRadius: 3 }} />
                    <span className="lbl">{randShort(v as number)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <Gauge label="Tender conversion" ratio={tender} detail={`${n('Tender')} tenders closed (won or Out-Sold)`} />
        <Gauge label="SLA renewal" ratio={sla} detail={`${n('SLA')} SLAs closed (won or Out-Sold)`} />
      </section>
    </>
  );
}

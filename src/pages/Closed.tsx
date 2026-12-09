import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';

import { useData } from '../app/data';
import { usePeriod } from '../app/period';
import { monthKey, periodLabel } from '../domain/dates';
import { percent, rand, shortDate } from '../domain/format';
import { groupOf } from '../domain/groups';
import { closeTiming, winRate } from '../domain/measures';
import { MonthPicker } from '../ui/MonthPicker';
import { Money, PageHead, Tile } from '../ui/bits';
import { Chips, GroupSelect, type GroupChoice } from '../ui/filters';

const OUTCOMES = ['All', 'Won', 'Out-Sold', 'Canceled'] as const;

/** Deals closed in the chosen months, by actual close date. */
export function Closed() {
  const { opportunities, today } = useData();
  const { months, monthSet } = usePeriod();
  const [group, setGroup] = useSticky<GroupChoice>('group', 'All');
  const [outcome, setOutcome] = useSticky<(typeof OUTCOMES)[number]>('closed.outcome', 'All');
  const inPeriod = opportunities.filter((o) => o.state !== 'Open' && o.actualCloseDate && monthSet.has(monthKey(o.actualCloseDate)) && (group === 'All' || groupOf(o.company) === group));
  const list = inPeriod.filter((o) => outcome === 'All' || o.status === outcome).sort((a, b) => (a.actualCloseDate! < b.actualCloseDate! ? 1 : -1));
  const wonValue = inPeriod.filter((o) => o.status === 'Won').reduce((t, o) => t + (o.actual ?? 0), 0);
  const lostValue = inPeriod.filter((o) => o.status === 'Out-Sold').reduce((t, o) => t + (o.forecast ?? 0), 0);
  return (
    <>
      <PageHead title="Closed opportunities" right={<span className="period">{periodLabel(months)}</span>} />
      <div className="filters"><MonthPicker today={today} /><GroupSelect value={group} onChange={setGroup} /><Chips label="Outcome" options={OUTCOMES} value={outcome} onChange={setOutcome} /></div>
      <section className="tiles">
        <Tile label="Won" value={<span className="pos"><Money value={wonValue} /></span>} sub={`${inPeriod.filter((o) => o.status === 'Won').length} deals`} />
        <Tile label="Lost to competitors" value={<Money value={lostValue} />} sub={`${inPeriod.filter((o) => o.status === 'Out-Sold').length} Out-Sold deals, at forecast value`} />
        <Tile label="Win rate" value={percent(winRate(inPeriod))} sub="Won ÷ (won + Out-Sold). Canceled is left out" />
      </section>
      <section className="card flush">
        <div style={{ overflowX: 'auto' }}>
          <Table>
            <thead><tr><th>Opportunity</th><th>Client</th><th>Company</th><th>Owner</th><th>Outcome</th><th className="num">Forecast</th><th className="num">Actual</th><th>Closed</th><th>Timing</th></tr></thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id}><td style={{ fontWeight: 500 }}>{o.name}</td><td>{o.clientName}</td><td>{o.company ?? '–'}</td><td>{o.ownerName}</td>
                  <td className={o.status === 'Won' ? 'pos' : o.status === 'Out-Sold' ? 'neg' : undefined}>{o.status}</td>
                  <td className="num">{o.forecast === null ? '–' : rand(o.forecast)}</td><td className="num">{o.actual === null ? '–' : rand(o.actual)}</td>
                  <td>{shortDate(o.actualCloseDate)}</td><td>{closeTiming(o, today) ?? '–'}</td></tr>
              ))}
              <tr className="total"><td colSpan={5}>Total ({list.length})</td><td className="num">{rand(list.reduce((t, o) => t + (o.forecast ?? 0), 0))}</td><td className="num">{rand(list.reduce((t, o) => t + (o.actual ?? 0), 0))}</td><td colSpan={2} /></tr>
            </tbody>
          </Table>
        </div>
      </section>
    </>
  );
}

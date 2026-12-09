import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';

import { Link } from 'react-router-dom';
import { useData } from '../app/data';
import { daysBetween } from '../domain/dates';
import { rand, shortDate } from '../domain/format';
import { groupOf } from '../domain/groups';
import { overdueOpportunities } from '../domain/measures';
import { Money, PageHead, Tile } from '../ui/bits';
import { GroupSelect, type GroupChoice } from '../ui/filters';

/** Open deals whose expected close date is before the 1st of this month (the Overdue Revenue rule). */
export function Overdue() {
  const { opportunities, me, today } = useData();
  const [group, setGroup] = useSticky<GroupChoice>('group', 'All');
  const [mine, setMine] = useSticky('overdue.mine', false);
  const list = overdueOpportunities(opportunities, today)
    .filter((o) => (group === 'All' || groupOf(o.company) === group) && (!mine || o.ownerId === me?.id))
    .map((o) => ({ o, late: daysBetween(o.expectedCloseDate!, today) }))
    .sort((a, b) => b.late - a.late);
  const total = list.reduce((t, x) => t + (x.o.forecast ?? 0), 0);
  const over90 = list.filter((x) => x.late > 90);
  return (
    <>
      <PageHead title="Overdue follow-ups" />
      <div className="filters">
        <GroupSelect value={group} onChange={setGroup} />
        <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10 }}><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />Only mine</label>
      </div>
      <section className="tiles">
        <Tile label="Overdue revenue" value={<span className="neg"><Money value={total} /></span>} sub="Forecast of open deals due before this month" />
        <Tile label="Overdue deals" value={list.length} sub="Still open after their expected close date" />
        <Tile label="More than 90 days late" value={<span className={over90.length ? 'neg' : undefined}>{over90.length}</span>} sub="Check whether these are still live" />
      </section>
      <section className="card flush">
        <div style={{ overflowX: 'auto' }}>
          <Table>
            <thead><tr><th>Opportunity</th><th>Client</th><th>Company</th><th>Owner</th><th className="num">Forecast</th><th>Expected close</th><th className="num">Days late</th></tr></thead>
            <tbody>
              {list.map(({ o, late }) => (
                <tr key={o.id}><td><Link to={`/opportunities?open=${o.id}`}>{o.name}</Link></td><td>{o.clientName}</td><td>{o.company ?? '–'}</td><td>{o.ownerName}</td>
                  <td className="num">{o.forecast === null ? '–' : rand(o.forecast)}</td><td>{shortDate(o.expectedCloseDate)}</td><td className="num neg" style={{ fontWeight: 600 }}>{late}</td></tr>
              ))}
              <tr className="total"><td colSpan={4}>Total ({list.length})</td><td className="num">{rand(total)}</td><td colSpan={2} /></tr>
            </tbody>
          </Table>
        </div>
      </section>
    </>
  );
}

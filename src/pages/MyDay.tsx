import { Link } from 'react-router-dom';
import { useData } from '../app/data';
import { daysBetween, monthKey } from '../domain/dates';
import { rand, randShort, shortDate } from '../domain/format';
import { overdueOpportunities } from '../domain/measures';
import { Tile } from '../ui/bits';

export function MyDay() {
  const { opportunities, me, today } = useData();
  const mine = opportunities.filter((o) => o.ownerId === me?.id);
  const open = mine.filter((o) => o.state === 'Open');
  const overdue = overdueOpportunities(mine, today).sort((a, b) => (a.expectedCloseDate! < b.expectedCloseDate! ? -1 : 1));
  const closing = open.filter((o) => o.expectedCloseDate && monthKey(o.expectedCloseDate) === monthKey(today));
  const closingTotal = closing.reduce((t, o) => t + (o.forecast ?? 0), 0);
  return (
    <>
      <header className="pagehead">
        <div><h1>Hello, {me?.name.split(' ')[0]}</h1><span className="lbl">{shortDate(today)} · your own deals</span></div>
        <Link className="btn" to="/opportunities/new">New opportunity</Link>
      </header>
      <section className="tiles">
        <Tile label="Follow-ups overdue" value={<span className="neg">{overdue.length}</span>} sub="Expected close date has passed" />
        <Tile label="Closing this month" value={rand(closingTotal)} sub={`${closing.length} opportunities, forecast value`} />
        <Tile label="My open pipeline" value={<span className="pos">{randShort(open.reduce((t, o) => t + (o.forecast ?? 0), 0))}</span>} sub={`${open.length} open opportunities`} />
      </section>
      <section className="card flush">
        <div className="card-head"><h2>Follow-ups due</h2><Link to="/overdue">See all overdue</Link></div>
        <table>
          <thead><tr><th>Client</th><th>Opportunity</th><th className="num">Forecast</th><th className="num">Days late</th></tr></thead>
          <tbody>{overdue.slice(0, 8).map((o) => <tr key={o.id}><td>{o.clientName}</td><td><Link to={`/opportunities?open=${o.id}`}>{o.name}</Link></td><td className="num">{o.forecast === null ? '–' : rand(o.forecast)}</td><td className="num neg">{daysBetween(o.expectedCloseDate!, today)}</td></tr>)}</tbody>
        </table>
        {overdue.length === 0 && <p className="lbl" style={{ padding: '0 20px 16px' }}>Nothing overdue.</p>}
      </section>
      <section className="card flush">
        <div className="card-head"><h2>Closing this month</h2></div>
        <table>
          <thead><tr><th>Client</th><th>Opportunity</th><th>Sales type</th><th className="num">Forecast</th><th>Expected close</th></tr></thead>
          <tbody>
            {closing.map((o) => <tr key={o.id}><td>{o.clientName}</td><td><Link to={`/opportunities?open=${o.id}`}>{o.name}</Link></td><td>{o.salesType ?? 'Not set'}</td><td className="num">{o.forecast === null ? '–' : rand(o.forecast)}</td><td>{shortDate(o.expectedCloseDate)}</td></tr>)}
            <tr className="total"><td colSpan={3}>Total</td><td className="num">{rand(closingTotal)}</td><td /></tr>
          </tbody>
        </table>
      </section>
    </>
  );
}

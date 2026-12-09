import { Table } from '../ui/Table';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../app/data';
import { summariseAccounts } from '../domain/accounts';
import { daysBetween, fiscalYearOf, monthsOfFiscalYear } from '../domain/dates';
import { rand, shortDate } from '../domain/format';
import { totalActual } from '../domain/measures';
import { PageHead, Tile } from '../ui/bits';
import { Chips } from '../ui/filters';
import { ContactSheet } from '../ui/ContactSheet';
import { ActivitySheet } from '../ui/ActivitySheet';
import type { Activity, Contact } from '../domain/types';

const FILTERS = ['All', 'Open', 'Won', 'Lost'] as const;

/** Everything about one municipality or client in one place. */
export function Municipality() {
  const { id } = useParams();
  const { accounts, contacts, opportunities, contracts, activities, today } = useData();
  const [flt, setFlt] = useState<(typeof FILTERS)[number]>('All');
  const [editing, setEditing] = useState<Contact | 'new' | null>(null);
  const [viewing, setViewing] = useState<Activity | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const account = accounts.find((a) => a.id === id);
  const summary = useMemo(() => (account ? summariseAccounts([account], opportunities, contracts, activities, today)[0] : null), [account, opportunities, contracts, activities, today]);
  if (!account || !summary) return <p>That account was not found. <Link to="/accounts">Back to accounts</Link></p>;

  const deals = opportunities.filter((o) => o.clientId === account.id);
  const shown = deals.filter((o) => flt === 'All' || o.state === flt);
  const fyWon = totalActual(deals, new Set(monthsOfFiscalYear(fiscalYearOf(today))));
  const mineContracts = contracts.filter((c) => c.clientId === account.id);
  const live = mineContracts.filter((c) => c.status !== 'Not renewed' && c.status !== 'Expired');
  const people = contacts.filter((c) => c.accountId === account.id);
  // Activities filed against the account itself or against any of its opportunities.
  const about = new Set([account.id, ...deals.map((o) => o.id)]);
  const history = activities.filter((a) => a.regardingId && about.has(a.regardingId) && a.start.slice(0, 10) <= today).sort((a, b) => (a.start < b.start ? 1 : -1)).slice(0, 12);

  return (
    <>
      <PageHead title={account.name} right={<Link className="btn" to={`/opportunities/new?client=${account.id}`}>New opportunity</Link>} />
      <div className="lbl" style={{ marginTop: -12, fontSize: 13 }}>
        <Link to="/accounts">Accounts and contacts</Link> · {[account.province, account.level && `${account.level} municipality`].filter(Boolean).join(' · ')}
        {summary.servedBy.map((g) => <span key={g} className="pill ontarget" style={{ marginLeft: 8 }}>{g} client</span>)}
      </div>
      {done && <div className="notice ok" role="status">{done}</div>}
      {editing && <ContactSheet contact={editing === 'new' ? undefined : editing} accountId={account.id} onClose={(ok) => { setEditing(null); setDone(ok ? 'Contact saved.' : null); }} />}
      {viewing && <ActivitySheet activity={viewing} onClose={(msg) => { setViewing(null); setDone(msg); }} />}
      <section className="tiles">
        <Tile label="Open opportunities" value={summary.openDeals} sub={`${rand(summary.openForecast)} forecast`} />
        <Tile label="Won this financial year" value={<span className="pos">{rand(fyWon)}</span>} sub="Since 1 March" />
        <Tile label="Live contracts" value={live.length} sub={live[0]?.endDate ? `Next ends ${shortDate(live.map((c) => c.endDate!).sort()[0])}` : 'None'} />
        <Tile label="Last contact" value={summary.lastContact ? `${daysBetween(summary.lastContact, today)} days ago` : 'Never'} sub={summary.lastContact ? shortDate(summary.lastContact) : ''} />
      </section>
      <section className="row">
        <div style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card flush">
            <div className="card-head"><h2>Opportunities</h2><Chips label="Show" options={FILTERS} value={flt} onChange={setFlt} /></div>
            <div style={{ overflowX: 'auto' }}>
              <Table>
                <thead><tr><th>Opportunity</th><th>Company</th><th>Sales type</th><th>Owner</th><th className="num">Forecast</th><th className="num">Actual</th><th>Status</th><th>Close date</th></tr></thead>
                <tbody>{shown.map((o) => <tr key={o.id}><td><Link to={`/opportunities?open=${o.id}`}>{o.name}</Link></td><td>{o.company ?? '–'}</td><td>{o.salesType ?? '–'}</td><td>{o.ownerName}</td><td className="num">{o.forecast === null ? '–' : rand(o.forecast)}</td><td className="num">{o.actual === null ? '–' : rand(o.actual)}</td><td>{o.status}</td><td>{shortDate(o.actualCloseDate ?? o.expectedCloseDate)}</td></tr>)}</tbody>
              </Table>
            </div>
          </div>
          <div className="card flush">
            <div className="card-head"><h2>Contracts</h2><Link to="/contracts">All contracts</Link></div>
            <Table>
              <thead><tr><th>Contract</th><th>Company</th><th>Start</th><th>End</th><th className="num">Value</th><th>Status</th></tr></thead>
              <tbody>{mineContracts.map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.company ?? '–'}</td><td>{shortDate(c.startDate)}</td><td>{shortDate(c.endDate)}</td><td className="num">{c.value === null ? '–' : rand(c.value)}</td><td>{c.status}</td></tr>)}</tbody>
            </Table>
            {mineContracts.length === 0 && <p className="lbl" style={{ padding: '0 20px 16px' }}>No contracts.</p>}
          </div>
        </div>
        <aside style={{ flex: '1 0 300px', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card"><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}><h2>Contacts</h2><button className="chip" onClick={() => setEditing('new')}>+ Add contact</button></div>
            {people.map((c) => (
              <div key={c.id} style={{ padding: '8px 0', borderTop: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}><strong>{c.fullName}</strong><div className="lbl">{c.jobTitle}</div>
                  <div style={{ fontSize: 13, overflowWrap: 'anywhere' }}>{c.phone && <a href={`tel:${c.phone.replace(/\s/g, '')}`}>{c.phone}</a>}{c.phone && c.email && ' · '}{c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}</div></div>
                <button className="chip" aria-label={`Edit ${c.fullName}`} onClick={() => setEditing(c)}>Edit</button>
              </div>
            ))}
            {people.length === 0 && <p className="lbl">No contacts yet.</p>}
          </div>
          <div className="card"><h2 style={{ marginBottom: 8 }}>Activity history</h2>
            {history.map((a) => (
              <button key={a.id} className="linkbtn" onClick={() => setViewing(a)} style={{ padding: '8px 0', borderTop: '1px solid #F1F5F9', fontSize: 13 }}>
                <strong>{a.subject}</strong> · {shortDate(a.start.slice(0, 10))}<div className="lbl">{a.kind} · {a.ownerName}{a.regardingId !== account.id && a.regardingName ? ` · ${a.regardingName}` : ''}</div>
              </button>
            ))}
            {history.length > 0 && <p className="lbl" style={{ margin: '6px 0 0' }}>Click an activity to see it, change it or delete it.</p>}
            {history.length === 0 && <p className="lbl">No activity logged.</p>}
          </div>
        </aside>
      </section>
    </>
  );
}

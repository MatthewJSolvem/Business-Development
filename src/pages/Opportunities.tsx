import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';
import { canEdit } from '../domain/permissions';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useData } from '../app/data';
import { shortDate, rand } from '../domain/format';
import { GROUPS, groupOf } from '../domain/groups';
import { closeTiming } from '../domain/measures';
import type { CompanyGroup, Opportunity } from '../domain/types';
import { PageHead } from '../ui/bits';
import { MonthPicker } from '../ui/MonthPicker';
import { usePeriod } from '../app/period';
import { monthKey } from '../domain/dates';
import { CloseForm } from './CloseForm';

type StateFilter = 'Open' | 'Won' | 'Lost' | 'All';

export function Opportunities() {
  const { opportunities, me, today } = useData();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const [state, setState] = useSticky<StateFilter>('opps.status', 'Open');
  const [group, setGroup] = useSticky<CompanyGroup | 'All'>('group', 'All');
  const [mineOnly, setMineOnly] = useSticky('opps.mine', false);
  const [text, setText] = useSticky('opps.find', '');
  const [anyMonth, setAnyMonth] = useSticky('opps.anyMonth', true);
  const { monthSet } = usePeriod();
  // Open deals count in their expected close month; won and lost deals in the month they closed (as in Sales summary).
  const inMonths = (o: Opportunity) => {
    if (anyMonth) return true;
    const d = o.state === 'Open' ? o.expectedCloseDate : o.actualCloseDate;
    return !!d && monthSet.has(monthKey(d));
  };
  const selectedId = params.get('open');
  const [closing, setClosing] = useState(false);

  const list = useMemo(() => opportunities.filter((o) =>
    (state === 'All' || o.state === state) && inMonths(o) && (group === 'All' || groupOf(o.company) === group) && (!mineOnly || o.ownerId === me?.id) &&
    (!text || `${o.name} ${o.clientName} ${o.ownerName}`.toLowerCase().includes(text.toLowerCase())),
  ), [opportunities, state, group, mineOnly, text, me, anyMonth, monthSet]);
  const total = list.reduce((t, o) => t + (o.forecast ?? 0), 0);
  const sel = opportunities.find((o) => o.id === selectedId) ?? null;
  const isOwner = !!sel && canEdit(sel, me);
  const select = (o: Opportunity | null) => { setClosing(false); setParams(o ? { open: o.id } : {}); };

  return (
    <>
      <PageHead title="Opportunities" right={<Link className="btn" to="/opportunities/new">New opportunity</Link>} />
      <div className="filters">
        <MonthPicker today={today} anyMonth={anyMonth} onAnyMonth={setAnyMonth} />
        <div className="field">Status
          <div style={{ display: 'flex', gap: 6 }}>{(['Open', 'Won', 'Lost', 'All'] as const).map((s) => <button key={s} className={s === state ? 'chip on' : 'chip'} aria-pressed={s === state} onClick={() => setState(s)}>{s}</button>)}</div>
        </div>
        <label className="field">Company group
          <select value={group} onChange={(e) => setGroup(e.target.value as CompanyGroup | 'All')}><option value="All">All groups</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select>
        </label>
        <label className="field">Find<input value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, client or owner" /></label>
        <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10 }}><input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />Only mine</label>
      </div>
      <section className="row">
        <div className="card flush" style={{ flex: '999 1 640px', overflowX: 'auto' }}>
          <Table>
            <thead><tr><th>Opportunity</th><th>Client</th><th>Company</th><th>Sales type</th><th>Owner</th><th className="num">Forecast</th><th>Expected close</th><th>Status</th><th>Timing</th></tr></thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id} className="click" onClick={() => select(o)} style={o.id === selectedId ? { background: 'var(--blue-soft)' } : undefined}>
                  <td style={{ fontWeight: 500 }}>{o.name}</td><td>{o.clientName}</td><td>{o.company ?? '–'}</td><td>{o.salesType ?? <span className="neg">Not set</span>}</td><td>{o.ownerName}</td>
                  <td className="num">{o.forecast === null ? <span className="neg">None</span> : rand(o.forecast)}</td><td>{shortDate(o.expectedCloseDate)}</td><td>{o.status}</td>
                  <td className={closeTiming(o, today) === 'Not closed' ? 'neg' : undefined}>{closeTiming(o, today) ?? '–'}</td>
                </tr>
              ))}
              <tr className="total"><td colSpan={5}>Total ({list.length})</td><td className="num">{rand(total)}</td><td colSpan={3} /></tr>
            </tbody>
          </Table>
        </div>
        {sel && (
          <aside className="card" aria-label="Opportunity details" style={{ flex: '1 0 340px', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><h2>{sel.name}</h2><button className="chip" aria-label="Close details" onClick={() => select(null)}>✕</button></div>
            <dl style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '6px 10px', margin: 0 }}>
              {[['Client', sel.clientName], ['Company', sel.company ?? '–'], ['Group', groupOf(sel.company) ?? '–'], ['Sales type', sel.salesType ?? 'Not set'], ['Owner', sel.ownerName],
                ['Status', sel.status], ['Forecast', sel.forecast === null ? 'None' : rand(sel.forecast)], ['Expected close', shortDate(sel.expectedCloseDate)],
                ['Proposal deadline', shortDate(sel.proposalDeadline)], ['Actual', sel.actual === null ? '–' : rand(sel.actual)], ['Closed on', shortDate(sel.actualCloseDate)]]
                .map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt className="lbl">{k}</dt><dd style={{ margin: 0 }}>{v}</dd></div>)}
            </dl>
            {sel.state === 'Open' && isOwner && !closing && (
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn ghost" onClick={() => nav(`/opportunities/${sel.id}/edit`)}>Edit</button>
                <button className="btn" onClick={() => setClosing(true)}>Close as won or lost</button>
              </div>
            )}
            {sel.state === 'Open' && !isOwner && <p className="lbl">Only the owner, {sel.ownerName}, or an admin can edit or close this opportunity.</p>}
            {closing && <CloseForm opportunity={sel} onDone={() => setClosing(false)} />}
          </aside>
        )}
      </section>
    </>
  );
}

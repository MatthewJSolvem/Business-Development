import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';

import { Link } from 'react-router-dom';
import { useData } from '../app/data';
import { daysToEnd, dueWithin, isUndecided, pastEnd } from '../domain/contracts';
import { rand, shortDate } from '../domain/format';
import { groupOf } from '../domain/groups';
import type { Contract } from '../domain/types';
import { PageHead } from '../ui/bits';
import { GroupSelect, type GroupChoice } from '../ui/filters';

type Window = 30 | 60 | 90 | 180 | 'past' | 'all';
const WINDOWS: [Window, string][] = [[30, 'Next 30 days'], [60, 'Next 60 days'], [90, 'Next 90 days'], [180, 'Next 180 days'], ['past', 'Past end, no decision']];

export function Contracts() {
  const { contracts, me, today, source } = useData();
  const [group, setGroup] = useSticky<GroupChoice>('group', 'All');
  const [win, setWin] = useSticky<Window>('contracts.window', 90);
  const [mine, setMine] = useSticky('contracts.mine', false);
  const scoped = contracts.filter((c) => (group === 'All' || groupOf(c.company) === group) && (!mine || c.ownerId === me?.id));
  const pick = (w: Window): Contract[] => (w === 'past' ? pastEnd(scoped, today) : w === 'all' ? scoped : dueWithin(scoped, today, w));
  const list = pick(win).sort((a, b) => ((a.endDate ?? '') < (b.endDate ?? '') ? -1 : 1));
  const sum = (l: Contract[]) => l.reduce((t, c) => t + (c.value ?? 0), 0);

  return (
    <>
      <PageHead title="Contracts and renewals" />
      {source.kind === 'dataverse' && contracts.length === 0 && <div className="notice">The contract table has not been created in Dataverse yet, so no contracts show here.</div>}
      <div className="filters">
        <GroupSelect value={group} onChange={setGroup} />
        <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10 }}><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />Only mine</label>
        <button className={win === 'all' ? 'chip on' : 'chip'} aria-pressed={win === 'all'} onClick={() => setWin('all')} style={{ marginBottom: 2 }}>All contracts</button>
      </div>
      <section className="tiles" aria-label="Renewals due">
        {WINDOWS.map(([w, label]) => {
          const l = pick(w), on = w === win;
          return (
            <button key={String(w)} className="card tile" aria-pressed={on} onClick={() => setWin(w)} style={{ textAlign: 'left', font: 'inherit', cursor: 'pointer', borderColor: on ? 'var(--blue)' : undefined, background: on ? 'var(--blue-soft)' : '#fff' }}>
              <span className="lbl" style={{ fontWeight: 600 }}>{label}</span>
              <span className={`value ${w === 'past' && l.length ? 'neg' : ''}`} style={{ fontSize: 22 }}>{rand(sum(l))}</span>
              <span className="lbl">{l.length} contracts</span>
            </button>
          );
        })}
      </section>
      <section className="card flush">
        <div style={{ overflowX: 'auto' }}>
          <Table>
            <thead><tr><th>Contract</th><th>Client</th><th>Company</th><th>Owner</th><th>Type</th><th>End date</th><th className="num">Days left</th><th className="num">Value</th><th>Status</th><th /></tr></thead>
            <tbody>
              {list.map((c) => {
                const d = daysToEnd(c, today);
                return (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 500 }}>{c.name}<div className="lbl">{c.number}</div></td>
                    <td>{c.clientId ? <Link to={`/accounts/${c.clientId}`}>{c.clientName}</Link> : c.clientName}</td><td>{c.company ?? '–'}</td><td>{c.ownerName}</td><td>{c.type ?? '–'}</td>
                    <td>{shortDate(c.endDate)}</td><td className={`num ${d !== null && d < 30 ? 'neg' : ''}`}>{d === null ? '–' : d < 0 ? `${-d} over` : d}</td>
                    <td className="num">{c.value === null ? '–' : rand(c.value)}</td><td>{c.status}</td>
                    <td>{c.ownerId === me?.id && isUndecided(c) && c.clientId && (
                      <Link className="chip" style={{ textDecoration: 'none', whiteSpace: 'nowrap' }} to={`/opportunities/new?client=${c.clientId}${c.company ? `&company=${encodeURIComponent(c.company)}` : ''}&type=SLA&name=${encodeURIComponent(`${c.name} renewal`)}`}>Create renewal</Link>
                    )}</td>
                  </tr>
                );
              })}
              <tr className="total"><td colSpan={7}>Total ({list.length})</td><td className="num">{rand(sum(list))}</td><td colSpan={2} /></tr>
            </tbody>
          </Table>
        </div>
      </section>
      <p className="lbl">Owners get reminders 180, 90, 60 and 30 days before the end date, then weekly after it until the contract is marked Renewed or Not renewed.</p>
    </>
  );
}

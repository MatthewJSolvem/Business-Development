import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../app/data';
import { summariseAccounts, type Relationship } from '../domain/accounts';
import { daysBetween } from '../domain/dates';
import { rand, shortDate } from '../domain/format';
import { GROUP_COLOURS } from '../domain/groups';
import { PageHead } from '../ui/bits';
import { Chips } from '../ui/filters';
import { ContactSheet } from '../ui/ContactSheet';
import type { Contact } from '../domain/types';

const RELS = ['All', 'Client', 'Prospect', 'Not contacted'] as const;
const REL_CLASS: Record<Relationship, string> = { Client: 'ontarget', Prospect: 'atrisk', 'Not contacted': 'nodata' };

export function Accounts() {
  const { accounts, contacts, opportunities, contracts, activities, today } = useData();
  const [tab, setTab] = useSticky<'Accounts' | 'Contacts'>('accounts.tab', 'Accounts');
  const [rel, setRel] = useSticky<(typeof RELS)[number]>('accounts.relationship', 'All');
  const [province, setProvince] = useSticky('accounts.province', 'All');
  const [text, setText] = useSticky('accounts.find', '');
  const [editing, setEditing] = useState<Contact | 'new' | null>(null);
  const [saved, setSaved] = useState(false);
  const rows = useMemo(() => summariseAccounts(accounts, opportunities, contracts, activities, today), [accounts, opportunities, contracts, activities, today]);
  const provinces = [...new Set(accounts.map((a) => a.province).filter(Boolean))].sort() as string[];
  const shown = rows.filter((r) => (rel === 'All' || r.relationship === rel) && (province === 'All' || r.account.province === province) && r.account.name.toLowerCase().includes(text.toLowerCase()));
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const people = contacts.filter((c) => `${c.fullName} ${c.jobTitle ?? ''} ${byId.get(c.accountId ?? '')?.name ?? ''}`.toLowerCase().includes(text.toLowerCase()));

  return (
    <>
      <PageHead title="Accounts and contacts" right={<button className="btn" onClick={() => { setTab('Contacts'); setEditing('new'); }}>New contact</button>} />
      {saved && <div className="notice ok" role="status">Contact saved.</div>}
      {editing && <ContactSheet contact={editing === 'new' ? undefined : editing} onClose={(ok) => { setEditing(null); setSaved(ok); }} />}
      <div role="tablist" style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--line)' }}>
        {(['Accounts', 'Contacts'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} style={{ font: 'inherit', padding: '10px 14px', border: 0, background: 'none', cursor: 'pointer', color: tab === t ? 'var(--blue)' : 'var(--muted)', fontWeight: tab === t ? 600 : 400, borderBottom: `2px solid ${tab === t ? 'var(--blue)' : 'transparent'}` }}>{t}</button>
        ))}
      </div>
      <div className="filters">
        <label className="field">Find<input value={text} onChange={(e) => setText(e.target.value)} placeholder={tab === 'Accounts' ? 'Municipality name' : 'Name, role or municipality'} /></label>
        {tab === 'Accounts' && <>
          <label className="field">Province<select value={province} onChange={(e) => setProvince(e.target.value)}><option>All</option>{provinces.map((p) => <option key={p}>{p}</option>)}</select></label>
          <Chips label="Relationship" options={RELS} value={rel} onChange={setRel} />
        </>}
      </div>
      {tab === 'Accounts' ? (
        <section className="card flush">
          <div style={{ overflowX: 'auto' }}>
            <Table>
              <thead><tr><th>Account</th><th>Province</th><th>Level</th><th>Served by</th><th>Relationship</th><th className="num">Open deals</th><th className="num">Open forecast</th><th>Last contact</th><th>Owner</th></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.account.id}>
                    <td><Link to={`/accounts/${r.account.id}`} style={{ fontWeight: 600, textDecoration: 'none' }}>{r.account.name}</Link></td>
                    <td>{r.account.province ?? '–'}</td><td>{r.account.level ?? '–'}</td>
                    <td>{r.servedBy.length ? r.servedBy.map((g) => <span key={g} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginRight: 10 }}><span style={{ width: 10, height: 10, borderRadius: 99, background: GROUP_COLOURS[g] }} />{g}</span>) : <span className="lbl">None yet</span>}</td>
                    <td><span className={`pill ${REL_CLASS[r.relationship]}`}>{r.relationship}</span></td>
                    <td className="num">{r.openDeals}</td><td className="num">{r.openForecast ? rand(r.openForecast) : '–'}</td>
                    <td className={r.lastContact && daysBetween(r.lastContact, today) > 60 ? 'neg' : undefined}>{r.lastContact ? shortDate(r.lastContact) : 'Never'}</td><td>{r.owner ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          <p className="lbl" style={{ padding: '12px 20px', margin: 0 }}>Showing {shown.length} of {rows.length} accounts. Click a name to open its page.</p>
        </section>
      ) : (
        <section className="card flush">
          <Table>
            <thead><tr><th>Name</th><th>Role</th><th>Account</th><th>Phone</th><th>Email</th><th /></tr></thead>
            <tbody>{people.map((c) => <tr key={c.id}><td style={{ fontWeight: 600 }}>{c.fullName}</td><td>{c.jobTitle ?? '–'}</td><td>{c.accountId ? <Link to={`/accounts/${c.accountId}`}>{byId.get(c.accountId)?.name}</Link> : '–'}</td><td>{c.phone ? <a href={`tel:${c.phone.replace(/\s/g, '')}`}>{c.phone}</a> : '–'}</td><td>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : '–'}</td>
              <td className="num"><button className="chip" aria-label={`Edit ${c.fullName}`} onClick={() => setEditing(c)}>Edit</button></td></tr>)}</tbody>
          </Table>
        </section>
      )}
    </>
  );
}

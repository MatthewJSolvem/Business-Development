import { useEffect, useState } from 'react';
import { useData } from '../app/data';
import { addDays } from '../domain/dates';
import { shortDate } from '../domain/format';
import type { ChangeRecord } from '../domain/types';
import { PageHead } from '../ui/bits';
import { Chips } from '../ui/filters';

const ACTIONS = ['All', 'Created', 'Edited', 'Closed', 'Deleted'] as const;
const PERIODS = [['Last 7 days', 7], ['Last 30 days', 30], ['All', 0]] as const;

export function Admin() {
  const { source, today } = useData();
  const [tab, setTab] = useState<'Change log' | 'Users and roles'>('Change log');
  const [changes, setChanges] = useState<ChangeRecord[] | null>(null);
  const [action, setAction] = useState<(typeof ACTIONS)[number]>('All');
  const [who, setWho] = useState('All');
  const [days, setDays] = useState<number>(30);
  const [text, setText] = useState('');

  useEffect(() => {
    let live = true;
    void source.listChanges().then((c) => { if (live) setChanges(c); });
    return () => { live = false; };
  }, [source]);

  const people = [...new Set((changes ?? []).map((c) => c.who))].sort();
  const from = days ? addDays(today, -days) : '';
  const shown = (changes ?? []).filter((c) => (action === 'All' || c.action === action) && (who === 'All' || c.who === who) && c.when.slice(0, 10) >= from
    && `${c.recordName} ${c.field ?? ''}`.toLowerCase().includes(text.toLowerCase()));

  return (
    <>
      <PageHead title="Administration" />
      <div role="tablist" style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--line)' }}>
        {(['Change log', 'Users and roles'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} style={{ font: 'inherit', padding: '10px 14px', border: 0, background: 'none', cursor: 'pointer', color: tab === t ? 'var(--blue)' : 'var(--muted)', fontWeight: tab === t ? 600 : 400, borderBottom: `2px solid ${tab === t ? 'var(--blue)' : 'transparent'}` }}>{t}</button>
        ))}
      </div>
      {tab === 'Change log' ? (changes === null ? <p>Loading…</p> : changes.length === 0 ? (
        <div className="card"><p style={{ margin: 0 }}>No changes to show yet. The change log reads the Dataverse audit history, which must be switched on for opportunities, accounts and contacts (see the setup instructions).</p></div>
      ) : <>
        <div className="filters">
          <label className="field">Find<input value={text} onChange={(e) => setText(e.target.value)} placeholder="Record or field" /></label>
          <label className="field">Who<select value={who} onChange={(e) => setWho(e.target.value)}><option>All</option>{people.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label className="field">When<select value={days} onChange={(e) => setDays(Number(e.target.value))}>{PERIODS.map(([l, d]) => <option key={l} value={d}>{l}</option>)}</select></label>
          <Chips label="Change" options={ACTIONS} value={action} onChange={setAction} />
        </div>
        <section className="card flush" aria-label="Change log">
          <table>
            <thead><tr><th>When</th><th>Who</th><th>Record</th><th>Change</th><th>Field</th><th>Before</th><th>After</th></tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td>{shortDate(c.when.slice(0, 10))} {c.when.slice(11, 16)}</td><td>{c.who}</td>
                  <td><span className="lbl">{c.recordType}</span><br />{c.recordName}</td><td>{c.action}</td>
                  <td>{c.field ?? '–'}</td><td className="lbl">{c.before ?? '–'}</td><td style={{ fontWeight: 600 }}>{c.after ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="lbl" style={{ padding: '12px 20px', margin: 0 }}>Showing {shown.length} of {changes.length} changes.</p>
        </section>
      </>) : (
        <div className="card">
          <p style={{ marginTop: 0 }}>Who may sign in, and what they may do, is managed outside this platform:</p>
          <ul style={{ marginBottom: 0 }}>
            <li>Sign-in: users or groups assigned to the app registration in Microsoft Entra ("Assignment required" is on).</li>
            <li>Data access: each user's Dataverse security role. The platform reads and writes as the signed-in user, so it can never see more than they can.</li>
            <li>Everyone can see all companies. Only the owner of an opportunity, or an admin, can edit or close it. Admins are users who hold one of the Dataverse security roles named in the ADMIN_ROLES setting.</li>
          </ul>
        </div>
      )}
    </>
  );
}

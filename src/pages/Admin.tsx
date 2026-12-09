import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getConnector } from '../app/connection';
import type { CheckResult } from '../data/dataverse/checks';
import { useData } from '../app/data';
import { addDays } from '../domain/dates';
import { shortDate } from '../domain/format';
import type { ChangeRecord } from '../domain/types';
import { PageHead } from '../ui/bits';
import { Chips } from '../ui/filters';

const ACTIONS = ['All', 'Created', 'Edited', 'Closed', 'Deleted'] as const;
const TABS = ['Change log', 'Users and roles', 'Connection check'] as const;
type Tab = (typeof TABS)[number];
const PERIODS = [['Last 7 days', 7], ['Last 30 days', 30], ['All', 0]] as const;

export function Admin() {
  const { source, today } = useData();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.toLowerCase().replace(/ /g, '-') === params.get('tab')) ?? 'Change log';
  const setTab = (t: Tab) => setParams({ tab: t.toLowerCase().replace(/ /g, '-') });
  const [changes, setChanges] = useState<ChangeRecord[] | null>(null);
  const [action, setAction] = useSticky<(typeof ACTIONS)[number]>('changes.action', 'All');
  const [who, setWho] = useSticky('changes.who', 'All');
  const [days, setDays] = useSticky<number>('changes.days', 30);
  const [text, setText] = useSticky('changes.find', '');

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
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} style={{ font: 'inherit', padding: '10px 14px', border: 0, background: 'none', cursor: 'pointer', color: tab === t ? 'var(--blue)' : 'var(--muted)', fontWeight: tab === t ? 600 : 400, borderBottom: `2px solid ${tab === t ? 'var(--blue)' : 'transparent'}` }}>{t}</button>
        ))}
      </div>
      {tab === 'Connection check' ? <ConnectionCheck /> : tab === 'Change log' ? (changes === null ? <p>Loading…</p> : changes.length === 0 ? (
        <div className="card"><p style={{ margin: 0 }}>No changes to show yet. The change log reads the Dataverse audit history, which must be switched on for opportunities, accounts and contacts (see the setup instructions).</p></div>
      ) : <>
        <div className="filters">
          <label className="field">Find<input value={text} onChange={(e) => setText(e.target.value)} placeholder="Record or field" /></label>
          <label className="field">Who<select value={who} onChange={(e) => setWho(e.target.value)}><option>All</option>{people.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label className="field">When<select value={days} onChange={(e) => setDays(Number(e.target.value))}>{PERIODS.map(([l, d]) => <option key={l} value={d}>{l}</option>)}</select></label>
          <Chips label="Change" options={ACTIONS} value={action} onChange={setAction} />
        </div>
        <section className="card flush" aria-label="Change log">
          <Table>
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
          </Table>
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

const ICON = { pass: ['✓', 'var(--blue)'], warn: ['!', '#B45309'], fail: ['✕', 'var(--orange)'] } as const;

/** Read-only checks that the live Dataverse matches what the app expects. Nothing is saved. */
function ConnectionCheck() {
  const connector = getConnector();
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  if (!connector) {
    return <div className="card"><p style={{ margin: 0 }}>The app registration settings (TENANT_ID, CLIENT_ID and DATAVERSE_URL) are not on this site yet. Add them as repository variables, then run the "Deploy to GitHub Pages" workflow again.</p></div>;
  }
  const go = async () => {
    setBusy(true); setFailure(null);
    try {
      if (!connector.signedIn) await connector.signIn();
      setResults(await connector.run());
    } catch (e) {
      setFailure(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const fails = results?.filter((r) => r.status === 'fail').length ?? 0, warns = results?.filter((r) => r.status === 'warn').length ?? 0;
  return (
    <>
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
        <p style={{ margin: 0, maxWidth: 640 }}>Checks that the live Dataverse has the columns, choice values and links the app needs, and that you can read the data. It only reads: nothing is created, changed or deleted. {connector.signedIn ? '' : 'You will be asked to sign in with your Microsoft work account first.'}</p>
        <button className="btn" disabled={busy} onClick={() => void go()}>{busy ? 'Checking…' : connector.signedIn ? 'Run checks' : 'Sign in and run checks'}</button>
      </div>
      {failure && <div className="notice" role="alert">The check could not run: {failure}</div>}
      {results && (
        <section className="card flush" aria-label="Check results">
          <div className="card-head"><h2>{fails ? `${fails} problem${fails > 1 ? 's' : ''} to fix` : 'Ready for read-only live data'}</h2><span className="lbl">{results.length} checks, {warns} warning{warns === 1 ? '' : 's'}</span></div>
          <Table>
            <tbody>
              {results.map((r) => (
                <tr key={r.name}>
                  <td style={{ width: 36 }}><span aria-label={r.status} style={{ display: 'inline-grid', placeItems: 'center', width: 24, height: 24, borderRadius: 99, color: '#fff', fontWeight: 700, background: ICON[r.status][1] }}>{ICON[r.status][0]}</span></td>
                  <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{r.name}</td><td>{r.detail}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {!fails && <p className="lbl" style={{ padding: '12px 20px', margin: 0 }}>Next: set the repository variable DATA_SOURCE to readonly and run the deploy again. The site then shows live data, with saving switched off.</p>}
        </section>
      )}
    </>
  );
}

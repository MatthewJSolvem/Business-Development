import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useData } from '../app/data';
import { archive, archivedIds, noticesFor } from '../app/notifications';
import { rand } from '../domain/format';
import { LogActivitySheet } from './LogActivity';
import { exportPageToExcel } from './exporting';

const MAIN: [string, string][] = [
  ['/sales', 'Sales summary'], ['/trends', 'Trends'], ['/opportunities', 'Opportunities'], ['/managers', 'Manager performance'],
  ['/calendar', 'Activity calendar'], ['/map', 'Opportunity map'], ['/cold-calling', 'Leads and cold calling'],
];
const MISC: [string, string][] = [['/overdue', 'Overdue follow-ups'], ['/closed', 'Closed opportunities'], ['/contracts', 'Contracts and renewals'], ['/data-quality', 'Data quality']];
const SETTINGS: [string, string][] = [['/accounts', 'Accounts and contacts'], ['/admin', 'Administration']];

const link = ([to, label]: [string, string]) => (
  <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'nav active' : 'nav')}>{label}</NavLink>
);

function Sidebar({ open }: { open: boolean }) {
  const { source } = useData();
  return (
    <nav aria-label="Main" id="side" className={open ? 'side open' : 'side'}>
      <div className="brand"><div className="brand-mark" aria-hidden>BD</div><div><strong>Business Development</strong><div className="lbl">{source.kind === 'sample' ? 'Sample data' : 'Live data'}</div></div></div>
      <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav home active' : 'nav home')}>My day</NavLink>
      <div role="separator" className="sep" />
      {MAIN.map(link)}
      <div role="heading" aria-level={2} className="sec">Misc</div>
      {MISC.map(link)}
      <div role="heading" aria-level={2} className="sec">Settings</div>
      {SETTINGS.map(link)}
    </nav>
  );
}

function useOutsideClose(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open, close]);
  return ref;
}

function Search() {
  const { opportunities, accounts } = useData();
  const [q, setQ] = useState('');
  const ref = useOutsideClose(!!q, () => setQ(''));
  const term = q.trim().toLowerCase();
  const hits = useMemo(() => term.length < 2 ? null : {
    accounts: accounts.filter((a) => a.name.toLowerCase().includes(term)).slice(0, 5),
    opps: opportunities.filter((o) => o.name.toLowerCase().includes(term) || o.clientName.toLowerCase().includes(term)).slice(0, 6),
  }, [term, accounts, opportunities]);
  return (
    <div className="search" ref={ref}>
      <input type="search" aria-label="Search" placeholder="Search deals, municipalities or contacts" value={q} onChange={(e) => setQ(e.target.value)} />
      {hits && (
        <div className="card results" role="listbox" aria-label="Search results">
          {hits.accounts.length + hits.opps.length === 0 && <div className="result lbl">Nothing found for “{q}”</div>}
          {hits.accounts.length > 0 && <div className="lbl" style={{ padding: '6px 16px 2px' }}>Municipalities and accounts</div>}
          {hits.accounts.map((a) => <Link key={a.id} role="option" className="result" to={`/accounts/${a.id}`} onClick={() => setQ('')}>{a.name}<span className="lbl">{a.province ?? ''}</span></Link>)}
          {hits.opps.length > 0 && <div className="lbl" style={{ padding: '6px 16px 2px' }}>Opportunities</div>}
          {hits.opps.map((o) => <Link key={o.id} role="option" className="result" to={`/opportunities?open=${o.id}`} onClick={() => setQ('')}>{o.name}<span className="lbl">{o.status} · {o.forecast === null ? 'No forecast' : rand(o.forecast)}</span></Link>)}
        </div>
      )}
    </div>
  );
}

function Bell() {
  const { me, opportunities, contracts, today } = useData();
  const [open, setOpen] = useState(false);
  const [archived, setArchived] = useState(() => archivedIds());
  const ref = useOutsideClose(open, () => setOpen(false));
  const all = useMemo(() => (me ? noticesFor(me.id, opportunities, today, contracts) : []), [me, opportunities, today, contracts]);
  const fresh = all.filter((n) => !archived.has(n.id)), old = all.filter((n) => archived.has(n.id));
  const archiveAll = () => { archive(fresh.map((n) => n.id)); setArchived(archivedIds()); };
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="iconbtn" aria-label={`Notifications, ${fresh.length} new`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#334155" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
        {fresh.length > 0 && <span className="badge">{fresh.length}</span>}
      </button>
      {open && (
        <div className="card panel" role="dialog" aria-label="Notifications">
          <div className="card-head" style={{ borderBottom: '1px solid var(--line)' }}><strong>Notifications</strong>{fresh.length > 0 && <button className="chip" onClick={archiveAll}>Archive all</button>}</div>
          <div className="lbl" style={{ padding: '10px 16px 4px', fontWeight: 600 }}>New</div>
          {fresh.length === 0 && <p className="lbl" style={{ padding: '0 16px' }}>Nothing new.</p>}
          {fresh.map((n) => <Link key={n.id} to={n.link} className="result" onClick={() => setOpen(false)}><span><strong>{n.title}:</strong> {n.text}</span></Link>)}
          <div className="lbl" style={{ padding: '10px 16px 4px', fontWeight: 600 }}>Archive</div>
          {old.length === 0 && <p className="lbl" style={{ padding: '0 16px 12px' }}>Archived notices show here.</p>}
          {old.slice(0, 10).map((n) => <Link key={n.id} to={n.link} className="result" style={{ color: 'var(--muted)' }} onClick={() => setOpen(false)}>{n.title}: {n.text}</Link>)}
        </div>
      )}
    </div>
  );
}

/** Excel for the tables on the page and PDF (through the browser's print dialog) for the whole page, as shown. */
function Export() {
  const { today } = useData();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const ref = useOutsideClose(open, () => setOpen(false));
  const title = () => document.querySelector('main h1')?.textContent?.trim() || 'Business Development';
  const excel = async () => {
    setOpen(false);
    const n = await exportPageToExcel(document.querySelector('main')!, title(), today);
    setNote(n ? null : 'There is no table on this page to export. Use PDF instead, or switch to a list view.');
  };
  const pdf = () => { setOpen(false); document.title = `${title()} ${today}`; window.print(); document.title = 'Business Development'; };
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="chip" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)} style={{ minHeight: 42 }}>Export ▾</button>
      {open && (
        <div className="card panel" role="menu" aria-label="Export" style={{ width: 260 }}>
          <button role="menuitem" className="result" style={{ width: '100%', border: 0, background: 'none', font: 'inherit', cursor: 'pointer', textAlign: 'left' }} onClick={() => void excel()}><span><strong>Excel</strong><br /><span className="lbl">The tables on this page, as filtered</span></span></button>
          <button role="menuitem" className="result" style={{ width: '100%', border: 0, background: 'none', font: 'inherit', cursor: 'pointer', textAlign: 'left' }} onClick={pdf}><span><strong>PDF</strong><br /><span className="lbl">This page as shown. Choose "Save as PDF" in the print window</span></span></button>
        </div>
      )}
      {note && <div className="card panel" role="status" style={{ width: 300, padding: 12 }} onClick={() => setNote(null)}>{note}</div>}
    </div>
  );
}

const TABS: [string, string][] = [['/', 'My day'], ['/opportunities', 'Deals'], ['/calendar', 'Calendar']];

export function Layout({ children }: { children: ReactNode }) {
  const { me, error, loading, source } = useData();
  const [menu, setMenu] = useState(false);
  const [logging, setLogging] = useState(false);
  const [saved, setSaved] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(false), 3000); return () => clearTimeout(t); }, [saved]);
  const initials = me?.name.split(' ').map((w) => w[0]).slice(0, 2).join('') ?? '';
  return (
    <div className="app">
      <Sidebar open={menu} />
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <main>
        <div className="topbar">
          <button className="iconbtn phone-only" aria-label="Menu" aria-controls="side" aria-expanded={menu} onClick={() => setMenu(!menu)}>☰</button>
          <Search /><span className="desk-only"><Export /></span><Bell /><div className="avatar desk-only" title={me?.name}>{initials}</div>
        </div>
        {error && <div className="notice" role="alert">Could not load data: {error}</div>}
        {source.readOnly && <div className="notice" role="note">Live data, read-only: saving is switched off while the connection is tested.</div>}
        {saved && <div className="notice ok" role="status">Activity saved.</div>}
        {loading ? <p className="lbl">Loading…</p> : children}
      </main>
      <div className="phonebar phone-only">
        <button className="btn big" onClick={() => setLogging(true)}>+ Log a visit or call</button>
        <nav aria-label="Phone">
          {TABS.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'tab on' : 'tab')}>{l}</NavLink>)}
          <button className="tab" onClick={() => setMenu(true)}>More</button>
        </nav>
      </div>
      {logging && <LogActivitySheet onClose={(ok) => { setLogging(false); if (ok) setSaved(true); }} />}
    </div>
  );
}

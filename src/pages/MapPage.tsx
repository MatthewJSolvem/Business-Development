import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';
import { locate } from '../domain/locate';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../app/data';
import { usePeriod } from '../app/period';
import { monthKey, periodLabel } from '../domain/dates';
import { rand } from '../domain/format';
import { GROUPS, GROUP_COLOURS, groupOf } from '../domain/groups';
import type { CompanyGroup, Opportunity } from '../domain/types';
import { MonthPicker } from '../ui/MonthPicker';
import { PageHead } from '../ui/bits';
import { MAP_H, MAP_W, PROVINCES, project } from '../ui/saMap';

type Show = 'Both' | 'Won' | 'In progress';

/** Won deals (closed in the chosen months) and open deals, pinned at their client. Filled = won, hollow = in progress. */
export function MapPage() {
  const { opportunities, accounts, today } = useData();
  const { months, monthSet } = usePeriod();
  const [groups, setGroups] = useState<Set<CompanyGroup>>(new Set(GROUPS));
  const [show, setShow] = useSticky<Show>('map.show', 'Both');
  const [province, setProvince] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const byId = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  // Address coordinates when the account has them, otherwise the centre of its municipality.
  const places = useMemo(() => new Map(accounts.flatMap((a) => { const p = locate(a); return p ? [[a.id, p] as const] : []; })), [accounts]);

  const deals = opportunities.filter((o) => {
    const g = groupOf(o.company);
    if (!g || !groups.has(g)) return false;
    const won = o.status === 'Won' && !!o.actualCloseDate && monthSet.has(monthKey(o.actualCloseDate));
    const open = o.state === 'Open';
    return (show !== 'In progress' && won) || (show !== 'Won' && open);
  });
  const located = deals.filter((o) => places.has(o.clientId ?? ''));
  const seen = new Map<string, number>();
  const pins = located.map((o) => {
    const a = byId.get(o.clientId!)!, where = places.get(a.id)!, p = project(where.lat, where.lon);
    const n = seen.get(a.id) ?? 0; seen.set(a.id, n + 1);
    const ang = n * 2.4, rad = n ? 6 + 3 * Math.sqrt(n) : 0;
    return { o, a, x: p.x + rad * Math.cos(ang), y: p.y + rad * Math.sin(ang), colour: GROUP_COLOURS[groupOf(o.company)!], won: o.status === 'Won' };
  });
  const sel = pins.find((p) => p.o.id === picked) ?? null;
  const prov = (name: string) => located.filter((o) => places.get(o.clientId!)!.province === name);
  const toggleGroup = (g: CompanyGroup) => setGroups((s) => { const x = new Set(s); if (x.has(g)) x.delete(g); else x.add(g); return x; });
  const unplaced = deals.length - located.length;
  const missing = [...new Set(deals.filter((o) => !places.has(o.clientId ?? '')).map((o) => o.clientName || 'no client'))].sort();

  return (
    <>
      <PageHead title="Opportunity map" right={<span className="period">{periodLabel(months)}</span>} />
      <div className="filters">
        <MonthPicker today={today} />
        <div className="field" role="group" aria-label="Company groups">Company groups
          <div style={{ display: 'flex', gap: 6 }}>{GROUPS.map((g) => (
            <button key={g} className="chip" aria-pressed={groups.has(g)} onClick={() => toggleGroup(g)} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', opacity: groups.has(g) ? 1 : 0.5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 99, background: GROUP_COLOURS[g] }} />{g}</button>))}</div>
        </div>
        <div className="field" role="group" aria-label="Show">Show
          <div style={{ display: 'flex', gap: 6 }}>{(['Both', 'Won', 'In progress'] as const).map((s) => <button key={s} className={s === show ? 'chip on' : 'chip'} aria-pressed={s === show} onClick={() => setShow(s)}>{s}</button>)}</div>
        </div>
      </div>
      <section className="row">
        <div className="card" style={{ flex: '999 1 520px', position: 'relative' }}>
          <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="img" aria-label="Map of South Africa with opportunity pins" style={{ width: '100%', height: 'auto', display: 'block' }}>
            {PROVINCES.map((p) => (
              <path key={p.code} d={p.d} fill={province === p.name ? '#DBEAFE' : '#F1F5F9'} stroke="#fff" strokeWidth={2} strokeLinejoin="round" style={{ cursor: 'pointer' }} onClick={() => setProvince(province === p.name ? null : p.name)}><title>{p.name}</title></path>
            ))}
            {PROVINCES.map((p) => <text key={p.code} x={p.lx} y={p.ly} textAnchor="middle" fontSize={p.code === 'GP' ? 12 : 15} fontWeight={600} fill="#475569" pointerEvents="none">{p.code}</text>)}
            {pins.map((p) => (
              <g key={p.o.id} transform={`translate(${p.x},${p.y})`} style={{ cursor: 'pointer' }} onClick={() => setPicked(p.o.id)} role="button" aria-label={`${p.o.name}, ${p.a.name}, ${p.won ? 'won' : 'in progress'}`} opacity={province && places.get(p.a.id)?.province !== province ? 0.25 : 1}>
                <path d="M0 0 C -4 -7 -9 -11 -9 -17 A9 9 0 1 1 9 -17 C 9 -11 4 -7 0 0 Z" fill={p.won ? p.colour : '#fff'} stroke={p.colour} strokeWidth={2.5} />
                <circle cy={-17} r={3.2} fill={p.won ? '#fff' : p.colour} />
                <title>{`${p.o.name} · ${p.a.name}`}</title>
              </g>
            ))}
          </svg>
          {sel && (
            <div className="card" role="dialog" aria-label="Pin details" style={{ position: 'absolute', right: 16, top: 16, width: 280, boxShadow: '0 8px 24px rgba(15,23,42,.15)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><strong>{sel.o.name}</strong><button className="chip" aria-label="Close" onClick={() => setPicked(null)}>✕</button></div>
              <div className="lbl">{sel.a.name}</div>
              <p style={{ margin: '8px 0' }}>{sel.o.company} · {sel.o.status}<br />{rand((sel.won ? sel.o.actual : sel.o.forecast) ?? 0)} {sel.won ? 'won' : 'forecast'}<br /><span className="lbl">Owner: {sel.o.ownerName}</span></p>
              <Link to={`/opportunities?open=${sel.o.id}`}>Open opportunity</Link>
            </div>
          )}
          <p className="lbl" style={{ margin: '8px 0 0' }}>Filled pin = won in the chosen months · hollow pin = in progress. Click a province to highlight it.{unplaced > 0 && ` ${unplaced} deals are not shown because their client isn't a municipality the map recognises (${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ` and ${missing.length - 5} more` : ''}).`}</p>
        </div>
        <aside className="card flush" style={{ flex: '1 0 400px' }}>
          <Table style={{ whiteSpace: 'nowrap' }}>
            <thead><tr><th>Province</th><th className="num">Won</th><th className="num">Won value</th><th className="num">In progress</th><th className="num">Forecast</th></tr></thead>
            <tbody>
              {PROVINCES.map((p) => p.name).sort().map((name) => {
                const l = prov(name), w = l.filter((o) => o.status === 'Won'), op = l.filter((o) => o.state === 'Open');
                return (
                  <tr key={name} className="click" onClick={() => setProvince(province === name ? null : name)} style={province === name ? { background: 'var(--blue-soft)' } : undefined}>
                    <td>{name}</td><td className="num">{w.length}</td><td className="num">{rand(sum(w, 'actual'))}</td><td className="num">{op.length}</td><td className="num">{rand(sum(op, 'forecast'))}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </aside>
      </section>
    </>
  );
}

const sum = (l: Opportunity[], k: 'actual' | 'forecast') => l.reduce((t, o) => t + (o[k] ?? 0), 0);

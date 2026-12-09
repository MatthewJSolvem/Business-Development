import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../app/data';
import { callsByWeek, funnel, latestCall, RESPONSES, type WeekPoint } from '../domain/coldCalling';
import { addDays, daysBetween } from '../domain/dates';
import { percent, shortDate } from '../domain/format';
import type { CallLog, ColdCallTarget } from '../domain/types';
import { PageHead } from '../ui/bits';

const TABS = ['Calls', 'Responses', 'Provinces', 'Call list', 'Follow-ups'] as const;
type Tab = (typeof TABS)[number];
const RANGES = [['Last 4 weeks', 28], ['Last 12 weeks', 84], ['All time', 0]] as const;
const NO_RESPONSE = 'No response yet';
const RESPONSE_OPTIONS = [...RESPONSES, NO_RESPONSE] as const;

const selectStyle = { font: 'inherit', fontSize: 13, padding: '6px 12px', borderRadius: 99, border: '1px solid var(--line)', background: '#fff' };

export function ColdCalling() {
  const { source, today } = useData();
  const [targets, setTargets] = useState<ColdCallTarget[]>([]);
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useSticky<Tab>('cold.tab', 'Calls');
  const [range, setRange] = useSticky<number>('cold.range', 84);
  const [province, setProvince] = useSticky('cold.province', 'All');
  const [level, setLevel] = useSticky('cold.level', 'All');
  const [caller, setCaller] = useSticky('cold.caller', 'All');
  const [responses, setResponses] = useSticky<string[]>('cold.responses', [...RESPONSE_OPTIONS]);

  useEffect(() => {
    let live = true;
    void source.listColdCalling().then((d) => { if (live) { setTargets(d.targets); setCalls(d.calls); setLoaded(true); } });
    return () => { live = false; };
  }, [source]);

  const provinces = [...new Set(targets.map((t) => t.province).filter(Boolean))].sort() as string[];
  const callers = [...new Set(calls.map((c) => c.callerName))].sort();
  const byId = useMemo(() => new Map(targets.map((t) => [t.accountId, t])), [targets]);
  const scoped = targets.filter((t) => (province === 'All' || t.province === province) && (level === 'All' || t.level === level));
  const scopedIds = new Set(scoped.map((t) => t.accountId));
  const from = range ? addDays(today, -range) : '';
  const shownCalls = calls.filter((c) => scopedIds.has(c.accountId) && c.date >= from && (caller === 'All' || c.callerName === caller)
    && responses.includes(c.response ?? NO_RESPONSE));
  const f = funnel(scoped, shownCalls);
  const weeks = callsByWeek(shownCalls);
  const filtered = province !== 'All' || level !== 'All' || caller !== 'All' || responses.length < RESPONSE_OPTIONS.length;

  if (!loaded) return <><PageHead title="Leads and cold calling" /><p>Loading…</p></>;
  if (!targets.length) {
    return (
      <>
        <PageHead title="Leads and cold calling" />
        <div className="card"><p style={{ margin: 0 }}>No cold-calling data yet. Once the cold-calling columns are added in Dataverse, the campaign shows here. The columns are listed in the setup instructions.</p></div>
      </>
    );
  }

  return (
    <>
      <PageHead title="Leads and cold calling" right={<span className="lbl">One campaign: {f.targets} target municipalities (existing group clients left out)</span>} />
      <div className="filters" role="group" aria-label="Call filters" style={{ alignItems: 'center' }}>
        <select aria-label="Date range" value={range} onChange={(e) => setRange(Number(e.target.value))} style={selectStyle}>
          {RANGES.map(([l, d]) => <option key={l} value={d}>{l}</option>)}
        </select>
        <select aria-label="Province" value={province} onChange={(e) => setProvince(e.target.value)} style={selectStyle}>
          <option value="All">All provinces</option>{provinces.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value)} style={selectStyle}>
          <option value="All">All levels</option>{['Metro', 'District', 'Local'].map((l) => <option key={l}>{l}</option>)}
        </select>
        <select aria-label="Caller" value={caller} onChange={(e) => setCaller(e.target.value)} style={selectStyle}>
          <option value="All">All callers</option>{callers.map((c) => <option key={c}>{c}</option>)}
        </select>
        <details style={{ position: 'relative' }}>
          <summary style={{ ...selectStyle, listStyle: 'none', cursor: 'pointer', display: 'inline-block' }}>
            Response{responses.length < RESPONSE_OPTIONS.length ? ` (${responses.length})` : ': all'} ▾
          </summary>
          <div className="card" role="group" aria-label="Responses to include" style={{ position: 'absolute', zIndex: 5, marginTop: 6, padding: 12, width: 260, display: 'grid', gap: 8, boxShadow: '0 8px 24px rgba(15,23,42,.12)' }}>
            {RESPONSE_OPTIONS.map((o) => (
              <label key={o} style={{ display: 'flex', gap: 8, fontSize: 13 }}>
                <input type="checkbox" checked={responses.includes(o)} onChange={() => setResponses((r) => (r.includes(o) ? r.filter((x) => x !== o) : [...r, o]))} />{o}
              </label>
            ))}
          </div>
        </details>
        {filtered && <button type="button" className="chip" onClick={() => { setProvince('All'); setLevel('All'); setCaller('All'); setResponses([...RESPONSE_OPTIONS]); }}>Clear filters</button>}
        <button type="button" onClick={() => setTab('Call list')} style={{ marginLeft: 'auto', font: 'inherit', fontSize: 13, color: 'var(--blue)', background: 'none', border: 0, cursor: 'pointer' }}>View calls with these filters →</button>
      </div>

      <div role="tablist" style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--line)' }}>
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} style={{ font: 'inherit', padding: '10px 14px', border: 0, background: 'none', cursor: 'pointer', color: tab === t ? 'var(--blue)' : 'var(--muted)', fontWeight: tab === t ? 600 : 400, borderBottom: `2px solid ${tab === t ? 'var(--blue)' : 'transparent'}` }}>{t}</button>
        ))}
      </div>

      {tab === 'Calls' && <>
        <section className="card" aria-label="Call volume">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
            <h2 style={{ margin: 0, fontSize: 16 }}>Call volume per week</h2>
            <Legend />
          </div>
          <AreaChart weeks={weeks} />
        </section>
        <section className="card" aria-label="Campaign stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16 }}>
          <Stat label="Calls made" value={shownCalls.length} />
          <Stat label="Municipalities called" value={f.called} sub={`of ${f.targets} (${percent(f.targets ? f.called / f.targets : null)})`} />
          <Stat label="Spoke to someone" value={f.spoke} sub={percent(f.called ? f.spoke / f.called : null)} />
          <Stat label="Reached decision-maker" value={f.decisionMaker} sub={percent(f.called ? f.decisionMaker / f.called : null)} />
          <Stat label="Interested" value={f.positive} sub={percent(f.called ? f.positive / f.called : null)} />
          <Stat label="Meetings booked" value={f.meetings} />
        </section>
        <section className="card" aria-label="Funnel">
          <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>Funnel</h2>
          {([['Targets', f.targets], ['Called', f.called], ['Spoke to someone', f.spoke], ['Decision-maker', f.decisionMaker], ['Interested', f.positive], ['Meeting booked', f.meetings]] as const).map(([l, n]) => (
            <div key={l} style={{ display: 'grid', gridTemplateColumns: '150px 1fr 48px', alignItems: 'center', gap: 12, marginBottom: 8 }}>
              <span className="lbl" style={{ fontSize: 13 }}>{l}</span>
              <div style={{ background: '#F1F5F9', borderRadius: 6, height: 18 }}><div style={{ width: `${f.targets ? (n / f.targets) * 100 : 0}%`, background: 'var(--blue)', height: '100%', borderRadius: 6 }} /></div>
              <span className="num" style={{ fontWeight: 600 }}>{n}</span>
            </div>
          ))}
        </section>
      </>}

      {tab === 'Responses' && (
        <section className="card flush">
          <Table>
            <thead><tr><th>Response</th><th className="num">Calls</th><th className="num">Share</th></tr></thead>
            <tbody>
              {RESPONSE_OPTIONS.map((o) => {
                const n = shownCalls.filter((c) => (c.response ?? NO_RESPONSE) === o).length;
                return <tr key={o}><td>{o}</td><td className="num">{n}</td><td className="num">{percent(shownCalls.length ? n / shownCalls.length : null)}</td></tr>;
              })}
            </tbody>
            <tfoot><tr><th>Total</th><th className="num">{shownCalls.length}</th><th /></tr></tfoot>
          </Table>
        </section>
      )}

      {tab === 'Provinces' && (
        <section className="card flush">
          <Table>
            <thead><tr><th>Province</th><th className="num">Targets</th><th className="num">Called</th><th className="num">Decision-maker</th><th className="num">Interested</th><th className="num">Meetings</th><th className="num">Coverage</th></tr></thead>
            <tbody>
              {provinces.filter((p) => province === 'All' || p === province).map((p) => {
                const pf = funnel(scoped.filter((t) => t.province === p), shownCalls);
                return <tr key={p}><td>{p}</td><td className="num">{pf.targets}</td><td className="num">{pf.called}</td><td className="num">{pf.decisionMaker}</td><td className="num">{pf.positive}</td><td className="num">{pf.meetings}</td><td className="num">{percent(pf.targets ? pf.called / pf.targets : null)}</td></tr>;
              })}
            </tbody>
            <tfoot><tr><th>Total</th><th className="num">{f.targets}</th><th className="num">{f.called}</th><th className="num">{f.decisionMaker}</th><th className="num">{f.positive}</th><th className="num">{f.meetings}</th><th className="num">{percent(f.targets ? f.called / f.targets : null)}</th></tr></tfoot>
          </Table>
        </section>
      )}

      {tab === 'Call list' && (
        <section className="card flush" aria-label="Call list">
          <Table>
            <thead><tr><th>Date</th><th>Municipality</th><th>Province</th><th>Caller</th><th>Reached</th><th>Response</th></tr></thead>
            <tbody>
              {[...shownCalls].sort((a, b) => (a.date < b.date ? 1 : -1)).map((c) => {
                const t = byId.get(c.accountId);
                return <tr key={c.id}><td>{shortDate(c.date)}</td><td><Place id={c.accountId} name={t?.municipality ?? ''} /></td><td>{t?.province ?? '–'}</td><td>{c.callerName}</td><td>{c.reached}</td><td>{c.response ?? '–'}</td></tr>;
              })}
            </tbody>
          </Table>
          <p className="lbl" style={{ padding: '12px 20px', margin: 0 }}>{shownCalls.length} calls match the filters.</p>
        </section>
      )}

      {tab === 'Follow-ups' && (
        <section className="card flush" aria-label="Follow-ups">
          <Table>
            <thead><tr><th>Follow up</th><th>Municipality</th><th>Next step</th><th>Last response</th><th>Caller</th><th>Incumbent</th></tr></thead>
            <tbody>
              {scoped.filter((t) => t.followUp && !t.existingClientGroup && (caller === 'All' || t.callerName === caller)).sort((a, b) => (a.followUp! < b.followUp! ? -1 : 1)).map((t) => {
                const late = daysBetween(t.followUp!, today) > 0, last = latestCall(calls, t.accountId);
                return (
                  <tr key={t.accountId}>
                    <td className={late ? 'neg' : undefined}>{shortDate(t.followUp!)}{late ? ' (overdue)' : ''}</td>
                    <td><Place id={t.accountId} name={t.municipality} /></td><td>{t.nextStep ?? '–'}</td>
                    <td>{last?.response ?? last?.reached ?? '–'}</td><td>{t.callerName ?? '–'}</td><td>{t.incumbent ?? '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </section>
      )}
    </>
  );
}

/** Links to the account page when the municipality is a CRM account. */
function Place({ id, name }: { id: string; name: string }) {
  return id.startsWith('cc:') ? <>{name}</> : <Link to={`/accounts/${id}`}>{name}</Link>;
}

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return <div><div className="lbl">{label}</div><div style={{ fontSize: 24, fontWeight: 700 }}>{value}</div>{sub && <div className="lbl">{sub}</div>}</div>;
}

const SERIES: [keyof Omit<WeekPoint, 'week'>, string, string][] = [
  ['calls', 'All calls', '#BFDBFE'], ['decisionMaker', 'Reached decision-maker', '#60A5FA'], ['positive', 'Interested', '#1D4ED8'],
];

function Legend() {
  return <div style={{ display: 'flex', gap: 14 }}>{SERIES.map(([, l, c]) => <span key={l} className="lbl" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><span style={{ width: 10, height: 10, borderRadius: 3, background: c }} />{l}</span>)}</div>;
}

/** Layered area chart: all calls behind, decision-makers and interested in front. Points show the numbers on hover. */
export function AreaChart({ weeks }: { weeks: WeekPoint[] }) {
  const W = 900, H = 220, L = 36, B = 24, T = 10;
  if (!weeks.length) return <p className="lbl">No calls in this range.</p>;
  const max = Math.max(4, ...weeks.map((w) => w.calls));
  const x = (i: number) => L + (weeks.length === 1 ? (W - L) / 2 : (i * (W - L - 30)) / (weeks.length - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, Math.round(max / 2), max];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Calls per week" style={{ width: '100%', height: 'auto' }}>
      {ticks.map((t) => <g key={t}><line x1={L} x2={W} y1={y(t)} y2={y(t)} stroke="#E2E8F0" /><text x={L - 8} y={y(t) + 4} fontSize="11" textAnchor="end" fill="#64748B">{t}</text></g>)}
      {SERIES.map(([k, , c]) => {
        const line = weeks.map((w, i) => `${x(i)},${y(w[k])}`).join(' ');
        return <g key={k}><polygon points={`${x(0)},${y(0)} ${line} ${x(weeks.length - 1)},${y(0)}`} fill={c} fillOpacity={0.55} /><polyline points={line} fill="none" stroke={c} strokeWidth={2} /></g>;
      })}
      {weeks.map((w, i) => (
        <g key={w.week}>
          {(weeks.length <= 14 || i % 2 === 0) && <text x={x(i)} y={H - 6} fontSize="11" textAnchor="middle" fill="#64748B">{shortDate(w.week).replace(/ \d{4}$/, '')}</text>}
          <circle cx={x(i)} cy={y(w.calls)} r={4} fill="#fff" stroke="#3B82F6" strokeWidth={2} data-testid="week-point">
            <title>{`Week of ${shortDate(w.week)}: ${w.calls} calls, ${w.decisionMaker} decision-makers, ${w.positive} interested`}</title>
          </circle>
        </g>
      ))}
    </svg>
  );
}

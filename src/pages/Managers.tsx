import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../app/data';
import { usePeriod } from '../app/period';
import { addDays, daysBetween, periodLabel, yearEarlier } from '../domain/dates';
import { groupOf } from '../domain/groups';
import { achievement, counts, totalActual, totalForecast } from '../domain/measures';
import { MonthPicker } from '../ui/MonthPicker';
import { AchievementPill, Money, PageHead } from '../ui/bits';
import { GroupSelect, type GroupChoice } from '../ui/filters';

export function Managers() {
  const { opportunities, source, today } = useData();
  const { months, monthSet } = usePeriod();
  const [group, setGroup] = useSticky<GroupChoice>('group', 'All');
  const [picked, setPicked] = useState<string | null>(null);
  const [lastDay, setLastDay] = useState<Record<string, string>>({});
  useEffect(() => { void source.lastActivity(addDays(today, -365), today).then(setLastDay).catch(() => setLastDay({})); }, [source, today]);

  const lastYear = useMemo(() => new Set(yearEarlier(months)), [months]);
  const inGroup = opportunities.filter((o) => group === 'All' || groupOf(o.company) === group);
  const base = inGroup.filter((o) => o.state !== 'Lost');

  const rows = [...new Set(inGroup.map((o) => o.ownerId))].map((id) => {
    const all = inGroup.filter((o) => o.ownerId === id), mine = base.filter((o) => o.ownerId === id);
    const f = totalForecast(mine, monthSet), a = totalActual(mine, monthSet), ly = totalActual(mine, lastYear);
    const last = lastDay[id] ?? null;
    const c = counts(all);
    return {
      id, name: all[0].ownerName, f, a, ly, open: c.open, won: c.won, lost: c.lost,
      onHold: all.filter((o) => o.status === 'On Hold').length,
      companies: [...new Set(all.map((o) => o.company).filter(Boolean))].join(' · '),
      sinceContact: last ? daysBetween(last, today) : null,
    };
  }).sort((x, y) => y.a - x.a);

  const selected = rows.find((r) => r.id === picked) ?? rows[0];
  const cards = selected ? [selected, ...rows.filter((r) => r.id !== selected.id)].slice(0, 3) : [];

  return (
    <>
      <PageHead title="Manager performance" right={<span className="period">{periodLabel(months)}</span>} />
      <div className="filters"><MonthPicker today={today} /><GroupSelect value={group} onChange={setGroup} /></div>
      <section className="card flush" aria-label="Ranking">
        <div className="card-head"><h2>Ranking</h2><span className="lbl">Ranked by actual. Click a manager to see their card first.</span></div>
        <div style={{ overflowX: 'auto' }}>
          <Table>
            <thead><tr><th>Rank</th><th>BD manager</th><th className="num">Open</th><th className="num">Forecast</th><th className="num">Actual</th><th className="num">Variance</th><th className="num">Achievement</th><th className="num">Same period last year</th><th className="num">Change</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className="click" onClick={() => setPicked(r.id)} style={r.id === selected?.id ? { background: 'var(--blue-soft)' } : undefined}>
                  <td className="lbl">{i + 1}</td><td style={{ fontWeight: 500 }}>{r.name}</td><td className="num">{r.open}</td>
                  <td className="num"><Money value={r.f} /></td><td className="num"><Money value={r.a} /></td><td className="num"><Money value={r.a - r.f} signed /></td>
                  <td className="num"><AchievementPill ratio={achievement(r.a, r.f)} /></td><td className="num"><Money value={r.ly} /></td>
                  <td className="num" style={{ fontWeight: 600 }}><span className={r.a - r.ly >= 0 ? 'pos' : 'neg'}>{r.a - r.ly >= 0 ? '▲' : '▼'} <Money value={Math.abs(r.a - r.ly)} /></span></td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      </section>
      <section aria-label="Manager cards" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        {cards.map((r, k) => {
          const st = [['In progress', r.open - r.onHold, '#1E40AF'], ['On hold', r.onHold, '#60A5FA'], ['Won', r.won, '#1D4ED8'], ['Lost (Out-Sold)', r.lost, '#CBD5E1']] as const;
          const mx = Math.max(1, ...st.map((s) => s[1]));
          return (
            <div key={r.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14, borderColor: k === 0 ? 'var(--blue)' : undefined }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <div className="avatar" style={{ background: 'var(--blue-soft)', color: 'var(--blue)' }}>{r.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</div>
                <div><strong>{r.name}</strong><div className="lbl">{r.companies}</div></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                <div><div style={{ fontSize: 22, fontWeight: 700 }}>{r.open}</div><div className="lbl">Open deals</div></div>
                <div><div style={{ fontSize: 22, fontWeight: 700 }} className={r.sinceContact !== null && r.sinceContact > 7 ? 'neg' : undefined}>{r.sinceContact === null ? '–' : `${r.sinceContact}d`}</div><div className="lbl" title="Days since the last appointment, call, email or task they own, or the last change they made to a deal (past year)">Since last activity</div></div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span className="lbl" style={{ fontWeight: 600 }}>Opportunities by status</span>
                {st.map(([label, n, c]) => (
                  <div key={label} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 28px', gap: 8, alignItems: 'center', fontSize: 13 }}>
                    <span className="lbl">{label}</span>
                    <div style={{ height: 14, background: '#F1F5F9', borderRadius: 4 }}><div style={{ height: 14, width: `${(n / mx) * 100}%`, background: c, borderRadius: 4 }} /></div>
                    <strong style={{ textAlign: 'right' }}>{n}</strong>
                  </div>
                ))}
              </div>
              <Link to={`/opportunities`} className="lbl">Open opportunities</Link>
            </div>
          );
        })}
      </section>
    </>
  );
}

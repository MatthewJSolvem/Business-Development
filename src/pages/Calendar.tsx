import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';
import { useMemo, useState } from 'react';
import { useData } from '../app/data';
import { addDays, monthKey, monthLabel, nextMonth, previousMonth } from '../domain/dates';
import { GROUPS, GROUP_COLOURS } from '../domain/groups';
import type { Activity, CompanyGroup } from '../domain/types';
import { PageHead } from '../ui/bits';
import { activityGroup } from '../domain/activityGroup';
import { activityDays } from '../domain/activityLog';
import { PlanActivitySheet } from '../ui/PlanActivity';
import { ActivitySheet } from '../ui/ActivitySheet';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const initials = (n: string) => n.split(' ').map((w) => w[0]).slice(0, 2).join('');
const time = (iso: string) => iso.slice(11, 16);
const DAY = (iso: string) => `${Number(iso.slice(8, 10))} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(iso.slice(5, 7)) - 1]}`;
/** On the first day the start time; on later days of a multi-day activity, a marker that it continues. */
function dayLabel(a: Activity, day: string): string {
  const [f, l] = activityDays(a);
  if (f === l || day === f) return time(a.start);
  return day === l ? `until ${time(a.end ?? a.start)}` : 'all day';
}
function span(a: Activity): string {
  const [f, l] = activityDays(a);
  if (f === l) return `${time(a.start)}${a.end ? `–${time(a.end)}` : ''}`;
  return `${DAY(f)} ${time(a.start)} to ${DAY(l)} ${time(a.end ?? a.start)}`;
}


export function Calendar() {
  const { activities, opportunities, today } = useData();
  const [month, setMonth] = useSticky('calendar.month', monthKey(today));
  const [tab, setTab] = useSticky<CompanyGroup | 'All'>('group', 'All');
  const [view, setView] = useSticky<'Month' | 'List'>('calendar.view', 'Month');
  const [adding, setAdding] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Activity | null>(null);

  const withGroup = useMemo(() => activities.map((a) => ({ a, g: activityGroup(a, opportunities) })), [activities, opportunities]);
  // An activity shows in every month and on every day it covers.
  const shown = withGroup.filter((x) => { const [f, l] = activityDays(x.a); return f.slice(0, 7) <= month && l.slice(0, 7) >= month && (tab === 'All' || x.g === tab); })
    .sort((x, y) => (x.a.start < y.a.start ? -1 : 1));

  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = addDays(first, -lead);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weeks = days[35].slice(0, 7) === month ? 6 : 5;

  return (
    <>
      <PageHead title="Activity calendar" right={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="chip" aria-label="Previous month" onClick={() => setMonth(previousMonth(month))}>‹</button>
          <strong style={{ minWidth: 90, textAlign: 'center' }}>{monthLabel(month)}</strong>
          <button className="chip" aria-label="Next month" onClick={() => setMonth(nextMonth(month))}>›</button>
          <button className="chip" onClick={() => setMonth(monthKey(today))}>Today</button>
          <button className="btn" onClick={() => setAdding(month === monthKey(today) ? today : `${month}-01` < today ? today : `${month}-01`)}>New activity</button>
        </div>} />
      {saved && <div className="notice ok" role="status">{saved}</div>}
      {adding && <PlanActivitySheet date={adding} onClose={(ok) => { setAdding(null); setSaved(ok ? 'Activity added to the calendar.' : null); }} />}
      {viewing && <ActivitySheet activity={viewing} onClose={(msg) => { setViewing(null); setSaved(msg); }} />}
      <div className="filters" style={{ justifyContent: 'space-between' }}>
        <div role="tablist" aria-label="Company" style={{ display: 'flex', gap: 6 }}>
          {(['All', ...GROUPS] as const).map((g) => (
            <button key={g} role="tab" aria-selected={tab === g} className={tab === g ? 'chip on' : 'chip'} onClick={() => setTab(g)} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              {g !== 'All' && <span style={{ width: 10, height: 10, borderRadius: 99, background: GROUP_COLOURS[g] }} />}{g}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>{(['Month', 'List'] as const).map((v) => <button key={v} className={v === view ? 'chip on' : 'chip'} aria-pressed={v === view} onClick={() => setView(v)}>{v}</button>)}</div>
      </div>
      {view === 'Month' ? (
        <section className="cal" aria-label={`Activities in ${monthLabel(month)}`}>
          {DOW.map((d) => <div key={d} className="dow">{d}</div>)}
          {days.slice(0, weeks * 7).map((d) => {
            const items = shown.filter((x) => { const [f, l] = activityDays(x.a); return f <= d && d <= l; });
            return (
              <div key={d} className={`${d.slice(0, 7) !== month ? 'out' : ''} ${d === today ? 'today' : ''}`}>
                {d >= today
                  ? <button className="daynum" aria-label={`Add an activity on ${d}`} title="Add an activity" onClick={() => setAdding(d)}>{Number(d.slice(8))}<span aria-hidden>+</span></button>
                  : <span className="lbl">{Number(d.slice(8))}</span>}
                {items.slice(0, 4).map(({ a, g }) => (
                  <div key={a.id} className="ev" tabIndex={0} role="button" onClick={() => setViewing(a)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setViewing(a); } }} aria-label={`${a.ownerName}, ${time(a.start)}, ${a.subject}, ${a.location ?? ''}`}>
                    <span className="ini" style={{ background: g ? GROUP_COLOURS[g] : '#64748B' }}>{initials(a.ownerName)}</span>
                    <span className="txt">{dayLabel(a, d)} {a.subject}</span>
                    <div className="tip" role="tooltip">
                      <strong>{a.ownerName}</strong><div className="lbl">{g ?? 'No company chosen'} · {span(a)}</div>
                      <div style={{ marginTop: 6 }}>📍 {a.location ?? 'No location'}</div><div>{a.subject}{a.regardingName ? ` · ${a.regardingName}` : ''}</div>
                    </div>
                  </div>
                ))}
                {items.length > 4 && <span className="lbl">+{items.length - 4} more</span>}
              </div>
            );
          })}
        </section>
      ) : (
        <section className="card flush">
          <Table>
            <thead><tr><th>Date</th><th>Time</th><th>Who</th><th>Company</th><th>What</th><th>Where</th></tr></thead>
            <tbody>{shown.map(({ a, g }) => <tr key={a.id} className="click" onClick={() => setViewing(a)}><td>{activityDays(a)[1] > activityDays(a)[0] ? `${a.start.slice(0, 10)} to ${activityDays(a)[1]}` : a.start.slice(0, 10)}</td><td>{time(a.start)}</td><td>{a.ownerName}</td><td>{g ?? '–'}</td><td>{a.subject}</td><td>{a.location ?? '–'}</td></tr>)}</tbody>
          </Table>
          {shown.length === 0 && <p className="lbl" style={{ padding: '0 20px 16px' }}>No activities this month.</p>}
        </section>
      )}
    </>
  );
}

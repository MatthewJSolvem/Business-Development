import { useState } from 'react';
import { useData } from '../app/data';
import { activityEditOf, validateEdit, type ActivityEdit } from '../domain/activityLog';
import { shortDate } from '../domain/format';
import { canEditActivity } from '../domain/permissions';
import type { Activity, CompanyGroup } from '../domain/types';
import { CompanyPicker } from './CompanyPicker';
import { activityGroup } from '../domain/activityGroup';

const time = (iso: string | null) => (iso ? iso.slice(11, 16) : '');

function when(a: Activity, isCall: boolean): string {
  const first = a.start.slice(0, 10), last = a.end?.slice(0, 10) ?? first;
  if (!isCall && last > first) return `${shortDate(first)}, ${time(a.start)} to ${shortDate(last)}, ${time(a.end)}`;
  return `${shortDate(first)}, ${time(a.start)}${!isCall && a.end && time(a.end) !== time(a.start) ? `–${time(a.end)}` : ''}`;
}

/** One activity: its details, and for its owner or an admin, Edit and Delete. */
export function ActivitySheet({ activity: a, onClose }: { activity: Activity; onClose: (done: string | null) => void }) {
  const { source, me, reload, opportunities } = useData();
  const shownGroup = activityGroup(a, opportunities);
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view');
  const [e, setE] = useState<ActivityEdit>(() => ({ ...activityEditOf(a), group: a.company ?? shownGroup }));
  const multi = e.endDate > e.date;
  const [errors, setErrors] = useState<ReturnType<typeof validateEdit>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const mayChange = canEditActivity(a, me);
  const isCall = a.kind === 'Phone call';
  const set = (k: Exclude<keyof ActivityEdit, 'group'>, v: string) => setE((x) => ({ ...x, [k]: v }));

  const run = async (work: () => Promise<void>, done: string) => {
    setBusy(true); setFailure(null);
    try {
      await work();
      await reload();
      onClose(done);
    } catch (x) {
      setFailure(x instanceof Error ? x.message : String(x));
      setBusy(false);
    }
  };
  const save = () => {
    const v = validateEdit(e, a.kind);
    setErrors(v);
    if (!Object.keys(v).length) void run(() => source.updateActivity(a, e), 'Activity saved.');
  };

  return (
    <div className="sheet-back" onClick={(x) => { if (x.target === x.currentTarget) onClose(null); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={mode === 'edit' ? 'Edit activity' : 'Activity'}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <strong style={{ fontSize: 17 }}>{mode === 'edit' ? 'Edit activity' : a.subject}</strong>
          <button className="iconbtn" aria-label="Close" onClick={() => onClose(null)}>✕</button>
        </div>
        {mode !== 'edit' && (
          <dl style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: '6px 10px', margin: 0 }}>
            {([['Kind', a.kind], ['Company', shownGroup ?? 'Not chosen'], ['When', when(a, isCall)],
              ['Who', a.ownerName], ['About', a.regardingName ?? '–'], ...(isCall ? [] : [['Where', a.location ?? '–']]), ['Status', a.state], ['Notes', a.note ?? '–']] as [string, string][])
              .map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt className="lbl">{k}</dt><dd style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{v}</dd></div>)}
          </dl>
        )}
        {mode === 'view' && mayChange && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={() => setMode('edit')}>Edit</button>
            <button className="btn ghost danger" onClick={() => setMode('delete')}>Delete</button>
          </div>
        )}
        {mode === 'view' && !mayChange && <p className="lbl">Only {a.ownerName || 'the owner'} or an admin can change or delete this activity.</p>}
        {mode === 'delete' && (
          <div className="notice" role="alert" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span>Delete this activity for good? This can't be undone.</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn danger" disabled={busy} onClick={() => void run(() => source.deleteActivity(a), 'Activity deleted.')}>{busy ? 'Deleting…' : 'Yes, delete it'}</button>
              <button className="btn ghost" disabled={busy} onClick={() => setMode('view')}>Keep it</button>
            </div>
          </div>
        )}
        {mode === 'edit' && (
          <>
            <label className="field">What it is about<input value={e.subject} aria-invalid={!!errors.subject} onChange={(x) => set('subject', x.target.value)} />{errors.subject && <span className="err">{errors.subject}</span>}</label>
            <CompanyPicker value={e.group} onChange={(g: CompanyGroup) => setE((x) => ({ ...x, group: g }))} error={errors.group} />
            <div style={{ display: 'grid', gridTemplateColumns: isCall ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 }}>
              <label className="field">{isCall ? 'Date' : 'First day'}<input type="date" value={e.date} aria-invalid={!!errors.date} onChange={(x) => { const d = x.target.value; setE((y) => ({ ...y, date: d, endDate: y.endDate < d ? d : y.endDate })); }} /></label>
              {!isCall && <label className="field">Last day<input type="date" value={e.endDate} min={e.date} aria-invalid={!!errors.endDate} onChange={(x) => set('endDate', x.target.value)} /></label>}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 }}>
              <label className="field">{isCall ? 'Time' : multi ? 'Starts at' : 'From'}<input type="time" value={e.start} aria-invalid={!!errors.start} onChange={(x) => set('start', x.target.value)} /></label>
              {!isCall && <label className="field">{multi ? 'Ends at' : 'To'}<input type="time" value={e.end} aria-invalid={!!errors.end} onChange={(x) => set('end', x.target.value)} /></label>}
            </div>
            {(errors.date || errors.endDate || errors.start || errors.end) && <span className="field"><span className="err">{errors.date ?? errors.endDate ?? errors.start ?? errors.end}</span></span>}
            {!isCall && <label className="field">Where<input value={e.location} onChange={(x) => set('location', x.target.value)} /></label>}
            <label className="field">Notes<textarea rows={3} value={e.note} onChange={(x) => set('note', x.target.value)} /></label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn big" style={{ flex: 1 }} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
              <button className="btn ghost" disabled={busy} onClick={() => { setMode('view'); setE(activityEditOf(a)); setErrors({}); }}>Cancel</button>
            </div>
          </>
        )}
        {failure && <div className="notice" role="alert">Could not {mode === 'delete' ? 'delete' : 'save'}: {failure}</div>}
      </div>
    </div>
  );
}

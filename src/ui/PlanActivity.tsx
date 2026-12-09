import { useState } from 'react';
import { useData } from '../app/data';
import { LOG_KINDS, validatePlan, type PlanActivityRequest } from '../domain/activityLog';
import { CompanyPicker, groupForDeal, usualGroup } from './CompanyPicker';

/** Sheet for booking a visit, call or meeting ahead, from the Activity calendar. */
export function PlanActivitySheet({ date, onClose }: { date: string; onClose: (saved: boolean) => void }) {
  const { source, accounts, opportunities, today, reload, me } = useData();
  const [r, setR] = useState<PlanActivityRequest>(() => ({ kind: 'Meeting', subject: '', accountId: '', opportunityId: null, date, endDate: date, start: '09:00', end: '10:00', location: '', note: '', group: usualGroup(me?.id, opportunities) }));
  const [days, setDays] = useState(false);
  const [errors, setErrors] = useState<ReturnType<typeof validatePlan>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const deals = opportunities.filter((o) => o.clientId === r.accountId && o.state === 'Open');
  const set = <K extends keyof PlanActivityRequest>(k: K, v: PlanActivityRequest[K]) => setR((x) => ({ ...x, [k]: v }));
  const err = (k: keyof PlanActivityRequest) => errors[k] && <span className="err">{errors[k]}</span>;

  const save = async () => {
    const e = validatePlan(r, today);
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setFailure(null);
    try {
      await source.planActivity(r);
      await reload();
      onClose(true);
    } catch (x) {
      setFailure(x instanceof Error ? x.message : String(x));
      setBusy(false);
    }
  };

  return (
    <div className="sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(false); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="New activity">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 17 }}>New activity</strong>
          <button className="iconbtn" aria-label="Close" onClick={() => onClose(false)}>✕</button>
        </div>
        <div role="group" aria-label="Kind" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {LOG_KINDS.map((k) => <button key={k} type="button" className={r.kind === k ? 'chip on' : 'chip'} aria-pressed={r.kind === k} onClick={() => set('kind', k)}>{k}</button>)}
        </div>
        <label className="field">What it is about
          <input value={r.subject} aria-invalid={!!errors.subject} placeholder="For example: SLA renewal terms" onChange={(e) => set('subject', e.target.value)} />{err('subject')}
        </label>
        <label className="field">Municipality or account
          <select value={r.accountId} aria-invalid={!!errors.accountId} onChange={(e) => setR({ ...r, accountId: e.target.value, opportunityId: null })}>
            <option value="">Choose…</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>{err('accountId')}
        </label>
        <label className="field">Linked opportunity (optional)
          <select value={r.opportunityId ?? ''} onChange={(e) => setR({ ...r, opportunityId: e.target.value || null, group: groupForDeal(e.target.value || null, opportunities, r.group) })} disabled={!r.accountId}>
            <option value="">None</option>{deals.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
        <CompanyPicker value={r.group} onChange={(g) => set('group', g)} error={errors.group} />
        <label className="check">
          <input type="checkbox" checked={days} onChange={(e) => { setDays(e.target.checked); if (!e.target.checked) set('endDate', r.date); }} />Runs over more than one day
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: days ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)', gap: 8 }}>
          <label className="field">{days ? 'First day' : 'Date'}<input type="date" value={r.date} aria-invalid={!!errors.date} onChange={(e) => setR({ ...r, date: e.target.value, endDate: !days || (r.endDate ?? '') < e.target.value ? e.target.value : r.endDate })} /></label>
          {days && <label className="field">Last day<input type="date" value={r.endDate ?? r.date} min={r.date} aria-invalid={!!errors.endDate} onChange={(e) => set('endDate', e.target.value)} /></label>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 }}>
          <label className="field">{days ? 'Starts at' : 'From'}<input type="time" value={r.start} aria-invalid={!!errors.start} onChange={(e) => set('start', e.target.value)} /></label>
          <label className="field">{days ? 'Ends at' : 'To'}<input type="time" value={r.end} aria-invalid={!!errors.end} onChange={(e) => set('end', e.target.value)} /></label>
        </div>
        {(errors.date || errors.endDate || errors.start || errors.end) && <span className="field"><span className="err">{errors.date ?? errors.endDate ?? errors.start ?? errors.end}</span></span>}
        <label className="field">Where (optional)<input value={r.location} placeholder="The account's name if left empty" onChange={(e) => set('location', e.target.value)} /></label>
        <label className="field">Notes (optional)<textarea rows={2} value={r.note} onChange={(e) => set('note', e.target.value)} /></label>
        {failure && <div className="notice" role="alert">Could not save: {failure}</div>}
        <button className="btn big" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Add to calendar'}</button>
      </div>
    </div>
  );
}

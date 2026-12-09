import { useState } from 'react';
import { useData } from '../app/data';
import { LOG_KINDS, validateLog, type LogActivityRequest } from '../domain/activityLog';
import { CompanyPicker, groupForDeal, usualGroup } from './CompanyPicker';

/** Bottom sheet for logging a visit, call or meeting. Made for phones, works on any screen. */
export function LogActivitySheet({ onClose, accountId = '' }: { onClose: (saved: boolean) => void; accountId?: string }) {
  const { source, accounts, opportunities, today, reload, me } = useData();
  const [r, setR] = useState<LogActivityRequest>(() => ({ kind: 'Visit', accountId, opportunityId: null, note: '', followUp: null, group: usualGroup(me?.id, opportunities) }));
  const [errors, setErrors] = useState<ReturnType<typeof validateLog>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const deals = opportunities.filter((o) => o.clientId === r.accountId && o.state === 'Open');

  const save = async () => {
    const e = validateLog(r, today);
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setFailure(null);
    try {
      await source.logActivity(r);
      await reload();
      onClose(true);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  return (
    <div className="sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(false); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Log activity">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 17 }}>Log activity</strong>
          <button className="iconbtn" aria-label="Close" onClick={() => onClose(false)}>✕</button>
        </div>
        <div role="group" aria-label="Kind" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {LOG_KINDS.map((k) => <button key={k} type="button" className={r.kind === k ? 'chip on' : 'chip'} aria-pressed={r.kind === k} onClick={() => setR({ ...r, kind: k })}>{k}</button>)}
        </div>
        <label className="field">Municipality or account
          <select value={r.accountId} aria-invalid={!!errors.accountId} onChange={(e) => setR({ ...r, accountId: e.target.value, opportunityId: null })}>
            <option value="">Choose…</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          {errors.accountId && <span className="err">{errors.accountId}</span>}
        </label>
        <label className="field">Linked opportunity (optional)
          <select value={r.opportunityId ?? ''} onChange={(e) => setR({ ...r, opportunityId: e.target.value || null, group: groupForDeal(e.target.value || null, opportunities, r.group) })} disabled={!r.accountId}>
            <option value="">None</option>{deals.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
        <CompanyPicker value={r.group} onChange={(g) => setR({ ...r, group: g })} error={errors.group} />
        <label className="field">What happened
          <textarea rows={3} value={r.note} aria-invalid={!!errors.note} placeholder="Short note" onChange={(e) => setR({ ...r, note: e.target.value })} />
          {errors.note && <span className="err">{errors.note}</span>}
        </label>
        <label className="field">Next follow-up (optional)
          <input type="date" value={r.followUp ?? ''} aria-invalid={!!errors.followUp} onChange={(e) => setR({ ...r, followUp: e.target.value || null })} />
          {errors.followUp && <span className="err">{errors.followUp}</span>}
        </label>
        {failure && <div className="notice" role="alert">Could not save: {failure}</div>}
        <button className="btn big" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </div>
  );
}

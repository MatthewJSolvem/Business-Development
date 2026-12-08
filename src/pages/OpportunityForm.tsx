import { canEdit } from '../domain/permissions';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useData } from '../app/data';
import { COMPANIES, SALES_TYPES } from '../domain/choices';
import { monthLabel } from '../domain/dates';
import { rand } from '../domain/format';
import { groupOf } from '../domain/groups';
import type { Company, Rating, SalesType } from '../domain/types';
import { NEEDS_DEADLINE, emptyDraft, validateDraft, type DraftErrors, type OpportunityDraft } from '../domain/validation';
import { PageHead } from '../ui/bits';

/** The full page for logging a new opportunity, also used to edit one you own. */
export function OpportunityForm() {
  const { id } = useParams();
  const { source, accounts, opportunities, me, reload } = useData();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const existing = id ? opportunities.find((o) => o.id === id) : undefined;
  const [d, setD] = useState<OpportunityDraft>(() => existing ? {
    name: existing.name, clientId: existing.clientId, company: existing.company, salesType: existing.salesType, forecast: existing.forecast,
    expectedCloseDate: existing.expectedCloseDate, proposalDeadline: existing.proposalDeadline, status: existing.status === 'On Hold' ? 'On Hold' : 'In Progress',
    rating: existing.rating, description: existing.description ?? '',
  } : {
    // Prefill from a link, for example "Create renewal" on a contract or "New opportunity" on a municipality page.
    ...emptyDraft(),
    name: params.get('name') ?? '',
    clientId: params.get('client'),
    company: (COMPANIES as string[]).includes(params.get('company') ?? '') ? (params.get('company') as Company) : null,
    salesType: (SALES_TYPES as string[]).includes(params.get('type') ?? '') ? (params.get('type') as SalesType) : null,
  });
  const [errors, setErrors] = useState<DraftErrors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const set = <K extends keyof OpportunityDraft>(k: K, v: OpportunityDraft[K]) => setD((x) => ({ ...x, [k]: v }));

  const client = accounts.find((a) => a.id === d.clientId);
  const others = useMemo(() => opportunities.filter((o) => o.clientId && o.clientId === d.clientId && o.state === 'Open' && o.id !== id), [opportunities, d.clientId, id]);

  if (id && !existing) return <p>That opportunity was not found. <Link to="/opportunities">Back to opportunities</Link></p>;
  if (existing && !canEdit(existing, me)) return <p>Only the owner, {existing.ownerName}, or an admin can edit this opportunity. <Link to="/opportunities">Back</Link></p>;

  const save = async () => {
    const e = validateDraft(d);
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setFailure(null);
    try {
      const saved = existing ? await source.updateOpportunity(existing.id, d) : await source.createOpportunity(d);
      await reload();
      nav(`/opportunities?open=${saved.id}`);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : String(err));
    } finally { setBusy(false); }
  };

  const err = (k: keyof OpportunityDraft) => errors[k] ? <span className="err" id={`${k}-err`}>{errors[k]}</span> : null;
  const aria = (k: keyof OpportunityDraft) => ({ 'aria-invalid': !!errors[k], 'aria-describedby': errors[k] ? `${k}-err` : undefined });

  return (
    <>
      <PageHead title={existing ? 'Edit opportunity' : 'New opportunity'} right={
        <div style={{ display: 'flex', gap: 8 }}><Link className="btn ghost" to="/opportunities">Cancel</Link><button className="btn" onClick={() => void save()} disabled={busy}>{busy ? 'Saving…' : 'Save opportunity'}</button></div>
      } />
      {failure && <div className="notice" role="alert">Could not save: {failure}</div>}
      <section className="row">
        <form className="card" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate style={{ flex: '999 1 560px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <span className="lbl">Fields marked * are required.</span>
          <label className="field">Opportunity name *<input value={d.name} onChange={(e) => set('name', e.target.value)} {...aria('name')} />{err('name')}</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            <label className="field">Client *
              <select value={d.clientId ?? ''} onChange={(e) => set('clientId', e.target.value || null)} {...aria('clientId')}>
                <option value="">Choose a client</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>{err('clientId')}
            </label>
            <label className="field">Company *
              <select value={d.company ?? ''} onChange={(e) => set('company', (e.target.value || null) as Company | null)} {...aria('company')}>
                <option value="">Choose a company</option>{COMPANIES.map((c) => <option key={c}>{c}</option>)}
              </select>{err('company')}
            </label>
          </div>
          <div className="field" role="group" aria-label="Sales type">Sales type *
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {SALES_TYPES.map((t) => <button type="button" key={t} className={t === d.salesType ? 'chip on' : 'chip'} aria-pressed={t === d.salesType} onClick={() => set('salesType', t as SalesType)}>{t}</button>)}
            </div>{err('salesType')}
          </div>
          {d.salesType && NEEDS_DEADLINE.includes(d.salesType) && (
            <label className="field" style={{ padding: 12, background: 'var(--blue-soft)', borderRadius: 8 }}>Proposal submission deadline *
              <span className="hint">Required for Tender, Client - RFP and Direct - RFP</span>
              <input type="date" value={d.proposalDeadline ?? ''} onChange={(e) => set('proposalDeadline', e.target.value || null)} {...aria('proposalDeadline')} />{err('proposalDeadline')}
            </label>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            <label className="field">Forecast amount (R) *
              <input inputMode="decimal" value={d.forecast ?? ''} onChange={(e) => { const v = e.target.value.replace(/[\s,]/g, ''); set('forecast', v === '' ? null : Number(v)); }} {...aria('forecast')} />{err('forecast')}
            </label>
            <label className="field">Expected close date *<input type="date" value={d.expectedCloseDate ?? ''} onChange={(e) => set('expectedCloseDate', e.target.value || null)} {...aria('expectedCloseDate')} />{err('expectedCloseDate')}</label>
          </div>
          <div className="field">Status *
            <div style={{ display: 'flex', gap: 6 }}>{(['In Progress', 'On Hold'] as const).map((s) => <button type="button" key={s} className={s === d.status ? 'chip on' : 'chip'} aria-pressed={s === d.status} onClick={() => set('status', s)}>{s}</button>)}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            <label className="field">Rating (optional)
              <select value={d.rating ?? ''} onChange={(e) => set('rating', (e.target.value || null) as Rating | null)}><option value="">Not rated</option><option>Hot</option><option>Warm</option><option>Cold</option></select>
            </label>
            <label className="field">Currency<input value="Rand (R)" readOnly /></label>
          </div>
          <label className="field">Description (optional)<textarea rows={4} value={d.description} onChange={(e) => set('description', e.target.value)} /></label>
          <button type="submit" className="sr-only">Save</button>
        </form>
        <aside style={{ flex: '1 0 300px', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {others.length > 0 && (
            <div className="card" role="status" style={{ borderColor: '#F59E0B', background: '#FFFBEB', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ color: '#854D0E' }}>Check for a duplicate</strong>
              <span>{client?.name} already has {others.length} open {others.length === 1 ? 'opportunity' : 'opportunities'}:</span>
              {others.slice(0, 4).map((o) => <span key={o.id} style={{ fontWeight: 600 }}>{o.name} · {o.forecast === null ? 'no forecast' : rand(o.forecast)} · {o.company ?? ''}</span>)}
              <span className="lbl">Make sure this is a different deal before you save.</span>
            </div>
          )}
          <div className="card" style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: 8 }}>
            <strong style={{ gridColumn: '1 / -1' }}>Summary</strong>
            <span className="lbl">Client</span><span>{client?.name ?? '–'}</span>
            <span className="lbl">Province</span><span>{client?.province ?? '–'}</span>
            <span className="lbl">Group</span><span>{groupOf(d.company) ?? '–'}</span>
            <span className="lbl">Forecast</span><span style={{ fontWeight: 700 }}>{d.forecast ? rand(d.forecast) : '–'}</span>
            <span className="lbl">Counts in</span><span>{d.expectedCloseDate ? `${monthLabel(d.expectedCloseDate.slice(0, 7))} forecast` : '–'}</span>
            <span className="lbl">Owner</span><span>{existing?.ownerName ?? me?.name}</span>
          </div>
        </aside>
      </section>
    </>
  );
}

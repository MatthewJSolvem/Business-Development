import { useState } from 'react';
import { useData } from '../app/data';
import { contactDraft, emptyContact, validateContact, type ContactDraft } from '../domain/contacts';
import type { Contact } from '../domain/types';

/** Add a contact, or change one. Opened from Accounts and contacts and from a municipality's page. */
export function ContactSheet({ contact, accountId, onClose }: { contact?: Contact; accountId?: string; onClose: (saved: boolean) => void }) {
  const { source, accounts, reload } = useData();
  const [d, setD] = useState<ContactDraft>(() => (contact ? contactDraft(contact) : emptyContact(accountId)));
  const [errors, setErrors] = useState<ReturnType<typeof validateContact>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const set = (k: keyof ContactDraft, v: string) => setD((x) => ({ ...x, [k]: v }));
  const err = (k: keyof ContactDraft) => errors[k] && <span className="err">{errors[k]}</span>;
  const title = contact ? 'Edit contact' : 'New contact';

  const save = async () => {
    const e = validateContact(d);
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setFailure(null);
    try {
      if (contact) await source.updateContact(contact.id, d);
      else await source.createContact(d);
      await reload();
      onClose(true);
    } catch (x) {
      setFailure(x instanceof Error ? x.message : String(x));
      setBusy(false);
    }
  };

  return (
    <div className="sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(false); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 17 }}>{title}</strong>
          <button className="iconbtn" aria-label="Close" onClick={() => onClose(false)}>✕</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8 }}>
          <label className="field">First name<input value={d.firstName} autoComplete="off" onChange={(e) => set('firstName', e.target.value)} /></label>
          <label className="field">Surname<input value={d.lastName} autoComplete="off" aria-invalid={!!errors.lastName} onChange={(e) => set('lastName', e.target.value)} />{err('lastName')}</label>
        </div>
        <label className="field">Job title<input value={d.jobTitle} placeholder="For example: Chief Financial Officer" onChange={(e) => set('jobTitle', e.target.value)} /></label>
        <label className="field">Municipality or account
          <select value={d.accountId} aria-invalid={!!errors.accountId} onChange={(e) => set('accountId', e.target.value)}>
            <option value="">Choose…</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>{err('accountId')}
        </label>
        <label className="field">Phone<input type="tel" value={d.phone} aria-invalid={!!errors.phone} onChange={(e) => set('phone', e.target.value)} />{err('phone')}</label>
        <label className="field">Email<input type="email" value={d.email} aria-invalid={!!errors.email} onChange={(e) => set('email', e.target.value)} />{err('email')}</label>
        {failure && <div className="notice" role="alert">Could not save: {failure}</div>}
        <button className="btn big" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : contact ? 'Save changes' : 'Add contact'}</button>
      </div>
    </div>
  );
}

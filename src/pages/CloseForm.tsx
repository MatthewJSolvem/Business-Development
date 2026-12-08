import { useState } from 'react';
import { useData } from '../app/data';
import type { CloseRequest } from '../data/DataSource';
import type { Opportunity } from '../domain/types';

export function CloseForm({ opportunity, onDone }: { opportunity: Opportunity; onDone: () => void }) {
  const { source, reload, today } = useData();
  const [outcome, setOutcome] = useState<CloseRequest['outcome']>('Won');
  const [price, setPrice] = useState(opportunity.forecast?.toString() ?? '');
  const [date, setDate] = useState(today);
  const [winner, setWinner] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const amount = Number(price.replace(/[\s,]/g, ''));
    if (!price || Number.isNaN(amount) || amount < 0) return setError('Enter the final price in rand.');
    if (outcome === 'Out-Sold' && !winner.trim()) return setError('Enter who won it.');
    if (date > today) return setError('The close date cannot be in the future.');
    setBusy(true);
    try {
      await source.closeOpportunity(opportunity.id, { outcome, finalPrice: amount, closeDate: date, winner: winner.trim() || undefined });
      await reload();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }} style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
      <h2>Close this opportunity</h2>
      <div className="field">Outcome
        <div style={{ display: 'flex', gap: 6 }}>{(['Won', 'Out-Sold', 'Canceled'] as const).map((o) => <button type="button" key={o} className={o === outcome ? 'chip on' : 'chip'} aria-pressed={o === outcome} onClick={() => setOutcome(o)}>{o === 'Won' ? 'Won' : `Lost: ${o}`}</button>)}</div>
      </div>
      <label className="field">{outcome === 'Won' ? 'Final price (R) *' : 'Winning price (R) *'}<input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      <label className="field">Close date *<input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} /></label>
      {outcome === 'Out-Sold' && <label className="field">Who won it *<input value={winner} onChange={(e) => setWinner(e.target.value)} /></label>}
      {error && <p className="neg" role="alert" style={{ margin: 0 }}>{error}</p>}
      <div style={{ display: 'flex', gap: 8 }}><button type="button" className="btn ghost" onClick={onDone}>Cancel</button><button className="btn" disabled={busy}>Save</button></div>
    </form>
  );
}

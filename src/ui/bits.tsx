import type { ReactNode } from 'react';
import { achievementStatus } from '../domain/measures';
import { percent, rand } from '../domain/format';

export function PageHead({ title, right }: { title: string; right?: ReactNode }) {
  return <header className="pagehead"><h1>{title}</h1>{right}</header>;
}

export function Tile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'pos' | 'neg' }) {
  return (
    <div className="card tile">
      <span className="lbl" style={{ fontWeight: 600 }}>{label}</span>
      <span className={`value ${tone ?? ''}`}>{value}</span>
      {sub && <span className="lbl">{sub}</span>}
    </div>
  );
}

const CLASS = { 'On Target': 'ontarget', 'At Risk': 'atrisk', Behind: 'behind', 'No Data': 'nodata' } as const;

export function AchievementPill({ ratio }: { ratio: number | null }) {
  const s = achievementStatus(ratio);
  return <span className={`pill ${CLASS[s]}`} title={s}>{percent(ratio)}</span>;
}

const TONE = { 'On Target': 'var(--blue)', 'At Risk': '#B45309', Behind: 'var(--orange)', 'No Data': 'var(--muted)' } as const;

/** The achievement figure at tile size, coloured by its band, for use as a tile's main value. */
export function AchievementValue({ ratio }: { ratio: number | null }) {
  return <span style={{ color: TONE[achievementStatus(ratio)] }}>{percent(ratio)}</span>;
}

/** The band name (On Target, At Risk, Behind) as a small label. */
export function AchievementBand({ ratio }: { ratio: number | null }) {
  const s = achievementStatus(ratio);
  return <span className={`pill ${CLASS[s]}`}>{s}</span>;
}

export function Money({ value, signed }: { value: number; signed?: boolean }) {
  return <span className={signed ? (value >= 0 ? 'pos' : 'neg') : undefined}>{signed && value > 0 ? '+' : ''}{rand(value)}</span>;
}

/** A half-circle gauge with the percentage written in the middle. */
export function Gauge({ label, ratio, detail }: { label: string; ratio: number | null; detail: string }) {
  const r = Math.max(0, Math.min(1, ratio ?? 0));
  const a = Math.PI * (1 - r), x = 100 + 80 * Math.cos(a), y = 100 - 80 * Math.sin(a);
  return (
    <div className="card" style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <h2 style={{ alignSelf: 'flex-start' }}>{label}</h2>
      <div style={{ position: 'relative', width: 200, height: 110 }}>
        <svg viewBox="0 0 200 110" width="200" height="110" aria-hidden>
          <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#E2E8F0" strokeWidth="18" />
          {ratio !== null && r > 0 && <path d={`M20 100 A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} fill="none" stroke="#1D4ED8" strokeWidth="18" />}
        </svg>
        <span style={{ position: 'absolute', left: 0, right: 0, bottom: 6, textAlign: 'center', fontSize: 26, fontWeight: 700 }}>{percent(ratio)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', width: 200 }} className="lbl"><span>0%</span><span>100%</span></div>
      <span className="lbl">{detail}</span>
    </div>
  );
}

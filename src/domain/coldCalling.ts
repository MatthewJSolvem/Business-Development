import type { CallLog, ColdCallTarget, IsoDate } from './types';

export const RESPONSES = ['Interested - meeting booked', 'Interested - send information', 'Call back later', 'Not interested', 'Already has a supplier'] as const;

export interface Funnel { targets: number; called: number; spoke: number; decisionMaker: number; positive: number; meetings: number }

/**
 * The campaign funnel, counted per municipality (its best result so far).
 * Existing clients of the group are not targets.
 */
export function funnel(targets: ColdCallTarget[], calls: CallLog[]): Funnel {
  const live = targets.filter((t) => !t.existingClientGroup);
  const ids = new Set(live.map((t) => t.accountId));
  const per = new Map<string, CallLog[]>();
  for (const c of calls) if (ids.has(c.accountId)) per.set(c.accountId, [...(per.get(c.accountId) ?? []), c]);
  const any = (p: (c: CallLog) => boolean) => [...per.values()].filter((l) => l.some(p)).length;
  return {
    targets: live.length,
    called: per.size,
    spoke: any((c) => c.reached !== 'No answer'),
    decisionMaker: any((c) => c.reached === 'Decision-maker'),
    positive: any((c) => c.response === 'Interested - meeting booked' || c.response === 'Interested - send information'),
    meetings: any((c) => c.response === 'Interested - meeting booked'),
  };
}

/** Monday of the week the date falls in. */
export function weekStart(date: IsoDate): IsoDate {
  const t = Date.parse(`${date}T00:00:00Z`), dow = (new Date(t).getUTCDay() + 6) % 7;
  return new Date(t - dow * 86_400_000).toISOString().slice(0, 10);
}

export interface WeekPoint { week: IsoDate; calls: number; decisionMaker: number; positive: number }

export function callsByWeek(calls: CallLog[]): WeekPoint[] {
  const m = new Map<IsoDate, WeekPoint>();
  for (const c of calls) {
    const w = weekStart(c.date), p = m.get(w) ?? { week: w, calls: 0, decisionMaker: 0, positive: 0 };
    p.calls++;
    if (c.reached === 'Decision-maker') p.decisionMaker++;
    if (c.response?.startsWith('Interested')) p.positive++;
    m.set(w, p);
  }
  return [...m.values()].sort((a, b) => (a.week < b.week ? -1 : 1));
}

/** Latest response per municipality. */
export function latestCall(calls: CallLog[], accountId: string): CallLog | null {
  return calls.filter((c) => c.accountId === accountId).sort((a, b) => (a.date < b.date ? 1 : -1))[0] ?? null;
}

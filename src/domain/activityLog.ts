import type { IsoDate } from './types';

export const LOG_KINDS = ['Visit', 'Call', 'Meeting'] as const;
export type LogKind = (typeof LOG_KINDS)[number];

/** A visit, call or meeting that has just happened, logged from a phone. */
export interface LogActivityRequest {
  kind: LogKind;
  accountId: string;
  /** Set when the activity is about one opportunity; the activity is then filed against the deal. */
  opportunityId: string | null;
  note: string;
  /** Optional: books a follow-up appointment on this day. */
  followUp: IsoDate | null;
}

export function validateLog(r: LogActivityRequest, today: IsoDate): Partial<Record<keyof LogActivityRequest, string>> {
  const e: Partial<Record<keyof LogActivityRequest, string>> = {};
  if (!r.accountId) e.accountId = 'Choose the municipality or account.';
  if (!r.note.trim()) e.note = 'Say briefly what happened.';
  if (r.followUp && r.followUp <= today) e.followUp = 'The follow-up must be after today.';
  return e;
}

/** Subject line for the activity: the kind plus the first line of the note, kept short. */
export function logSubject(r: Pick<LogActivityRequest, 'kind' | 'note'>): string {
  const first = r.note.trim().split('\n')[0];
  return `${r.kind}: ${first.length > 80 ? `${first.slice(0, 77)}...` : first}`;
}

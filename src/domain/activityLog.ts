import type { Activity, CompanyGroup, IsoDate } from './types';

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
  /** Which company the activity is for. Saved in the activity's Category column. */
  group?: CompanyGroup | null;
}

export function validateLog(r: LogActivityRequest, today: IsoDate): Partial<Record<keyof LogActivityRequest, string>> {
  const e: Partial<Record<keyof LogActivityRequest, string>> = {};
  if (!r.accountId) e.accountId = 'Choose the municipality or account.';
  if (!r.note.trim()) e.note = 'Say briefly what happened.';
  if (r.followUp && r.followUp <= today) e.followUp = 'The follow-up must be after today.';
  if (!r.group) e.group = 'Choose the company.';
  return e;
}

/** Subject line for the activity: the kind plus the first line of the note, kept short. */
export function logSubject(r: Pick<LogActivityRequest, 'kind' | 'note'>): string {
  const first = r.note.trim().split('\n')[0];
  return `${r.kind}: ${first.length > 80 ? `${first.slice(0, 77)}...` : first}`;
}

/** A visit, call or meeting booked ahead from the Activity calendar. It is saved as an appointment so it shows in the calendar. */
export interface PlanActivityRequest {
  kind: LogKind;
  subject: string;
  accountId: string;
  opportunityId: string | null;
  date: IsoDate;
  /** The last day, for an activity that runs over several days. Empty or missing means the same day. */
  endDate?: IsoDate;
  /** "HH:MM", South African time. */
  start: string;
  end: string;
  /** Empty means the account's name. */
  location: string;
  note: string;
  group?: CompanyGroup | null;
}

export function validatePlan(r: PlanActivityRequest, today: IsoDate): Partial<Record<keyof PlanActivityRequest, string>> {
  const e: Partial<Record<keyof PlanActivityRequest, string>> = {};
  if (!r.subject.trim()) e.subject = 'Say what it is about.';
  if (!r.accountId) e.accountId = 'Choose the municipality or account.';
  if (!r.date) e.date = 'Choose a date.';
  else if (r.date < today) e.date = 'The date has passed. Use "Log a visit or call" for something that already happened.';
  if (!/^\d{2}:\d{2}$/.test(r.start)) e.start = 'Choose a start time.';
  const last = r.endDate || r.date;
  if (last < r.date) e.endDate = 'The last day can\'t be before the first.';
  else if (!/^\d{2}:\d{2}$/.test(r.end) || `${last}T${r.end}` <= `${r.date}T${r.start}`) e.end = 'The end must be after the start.';
  if (!r.group) e.group = 'Choose the company.';
  return e;
}

/** Changes to an activity that already exists. */
export interface ActivityEdit {
  subject: string;
  date: IsoDate;
  /** The last day; the same as `date` for a one-day activity. */
  endDate: IsoDate;
  /** "HH:MM", South African time. */
  start: string;
  end: string;
  location: string;
  note: string;
  group: CompanyGroup | null;
}

export function activityEditOf(a: Activity): ActivityEdit {
  return {
    subject: a.subject, date: a.start.slice(0, 10), endDate: (a.end && a.end.slice(0, 10) > a.start.slice(0, 10) ? a.end : a.start).slice(0, 10), start: a.start.slice(11, 16) || '09:00', end: a.end?.slice(11, 16) || a.start.slice(11, 16) || '10:00',
    location: a.location ?? '', note: a.note ?? '', group: a.company ?? null,
  };
}

export function validateEdit(r: ActivityEdit, kind: Activity['kind']): Partial<Record<keyof ActivityEdit, string>> {
  const e: Partial<Record<keyof ActivityEdit, string>> = {};
  if (!r.subject.trim()) e.subject = 'Say what it is about.';
  if (!r.date) e.date = 'Choose a date.';
  if (!/^\d{2}:\d{2}$/.test(r.start)) e.start = 'Choose a start time.';
  if (kind === 'Appointment') {
    if (r.endDate < r.date) e.endDate = 'The last day can\'t be before the first.';
    else if (!/^\d{2}:\d{2}$/.test(r.end) || `${r.endDate}T${r.end}` < `${r.date}T${r.start}`) e.end = 'The end must not be before the start.';
  }
  if (!r.group) e.group = 'Choose the company.';
  return e;
}

/** The days an activity covers, first to last (one day for most). */
export function activityDays(a: Pick<Activity, 'start' | 'end'>): [IsoDate, IsoDate] {
  const first = a.start.slice(0, 10), last = a.end?.slice(0, 10) ?? first;
  return [first, last > first ? last : first];
}

import { logSubject, type ActivityEdit, type LogActivityRequest, type PlanActivityRequest } from '../../domain/activityLog';
import { type ContactDraft } from '../../domain/contacts';
import {
  codeFor, COMPANY_CODES, OPPORTUNITY_STATE_CODES, OPPORTUNITY_STATUS_CODES, RATING_CODES, SALES_TYPE_CODES,
} from '../../domain/choices';
import type { Account, Activity, CompanyGroup, Contact, IsoDate, Opportunity } from '../../domain/types';
import { GROUPS } from '../../domain/groups';
import type { OpportunityDraft } from '../../domain/validation';
import { formatted } from './client';

// Column names come from the Dataverse review in the specification.
// tests/dataverse/schema.test.ts checks every one of them against the live metadata.

export const OPPORTUNITY_COLUMNS = [
  'opportunityid', 'name', '_customerid_value', 'cra0c_inzalodivision', 'purchaseprocess', 'statecode', 'statuscode',
  '_ownerid_value', 'estimatedvalue', 'actualvalue', 'estimatedclosedate', 'actualclosedate',
  'cra0c_proposalsubmissiondeadline', 'opportunityratingcode', 'description', 'createdon',
] as const;

export const ACCOUNT_COLUMNS = ['accountid', 'name', 'address1_stateorprovince', 'cra0c_dermacationcode', 'address1_latitude', 'address1_longitude'] as const;
export const CONTACT_COLUMNS = ['contactid', 'fullname', 'firstname', 'lastname', 'jobtitle', '_parentcustomerid_value', 'telephone1', 'emailaddress1'] as const;
export const APPOINTMENT_COLUMNS = ['activityid', 'subject', 'location', 'scheduledstart', 'scheduledend', '_ownerid_value', '_regardingobjectid_value', 'statecode', 'description', 'category'] as const;
export const PHONECALL_COLUMNS = ['activityid', 'subject', 'scheduledstart', 'scheduledend', 'actualend', '_ownerid_value', '_regardingobjectid_value', 'statecode', 'description', 'category'] as const;

type Row = Record<string, unknown>;

const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

/**
 * Dataverse returns date-only columns as "2026-12-31" and date-time columns in UTC.
 * Date-times are moved to South African time (UTC+2) before the day is taken,
 * so 31 Dec 23:30 SAST stays 31 Dec.
 */
export function toIsoDate(v: unknown): IsoDate | null {
  if (typeof v !== 'string' || !v) return null;
  if (!v.includes('T')) return v.slice(0, 10);
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t + 2 * 3600_000).toISOString().slice(0, 10);
}

function choice<T>(table: Record<number, T>, v: unknown): T | null {
  const n = num(v);
  return n === null ? null : table[n] ?? null;
}

export function mapOpportunity(r: Row): Opportunity {
  const state = choice(OPPORTUNITY_STATE_CODES, r.statecode) ?? 'Open';
  const status = choice(OPPORTUNITY_STATUS_CODES, r.statuscode) ?? (state === 'Won' ? 'Won' : state === 'Lost' ? 'Out-Sold' : 'In Progress');
  return {
    id: String(r.opportunityid),
    name: str(r.name) ?? '(no name)',
    clientId: str(r._customerid_value),
    clientName: formatted(r, '_customerid_value') ?? '',
    company: choice(COMPANY_CODES, r.cra0c_inzalodivision),
    salesType: choice(SALES_TYPE_CODES, r.purchaseprocess),
    state,
    status,
    ownerId: String(r._ownerid_value ?? ''),
    ownerName: formatted(r, '_ownerid_value') ?? '',
    forecast: num(r.estimatedvalue),
    actual: num(r.actualvalue),
    expectedCloseDate: toIsoDate(r.estimatedclosedate),
    actualCloseDate: toIsoDate(r.actualclosedate),
    proposalDeadline: toIsoDate(r.cra0c_proposalsubmissiondeadline),
    rating: choice(RATING_CODES, r.opportunityratingcode),
    description: str(r.description),
    createdOn: toIsoDate(r.createdon) ?? '',
  };
}

/** The body for creating or updating an opportunity. Nulls clear a column on update. */
export function opportunityBody(d: OpportunityDraft): Row {
  return {
    name: d.name.trim(),
    ...(d.clientId ? { 'customerid_account@odata.bind': `/accounts(${d.clientId})` } : {}),
    cra0c_inzalodivision: d.company ? codeFor(COMPANY_CODES, d.company) : null,
    purchaseprocess: d.salesType ? codeFor(SALES_TYPE_CODES, d.salesType) : null,
    estimatedvalue: d.forecast,
    estimatedclosedate: d.expectedCloseDate,
    // A date-and-time column (user local): midday SA time keeps the chosen day for everyone.
    cra0c_proposalsubmissiondeadline: d.proposalDeadline ? `${d.proposalDeadline}T12:00:00+02:00` : null,
    opportunityratingcode: d.rating ? codeFor(RATING_CODES, d.rating) : null,
    description: d.description.trim() || null,
    statuscode: d.status === 'On Hold' ? 2 : 1,
  };
}

export function mapAccount(r: Row): Account {
  return {
    id: String(r.accountid),
    name: str(r.name) ?? '(no name)',
    province: str(r.address1_stateorprovince),
    level: null,
    demarcationCode: str(r.cra0c_dermacationcode),
    latitude: num(r.address1_latitude),
    longitude: num(r.address1_longitude),
  };
}

export function mapContact(r: Row): Contact {
  return {
    id: String(r.contactid),
    fullName: str(r.fullname) ?? '(no name)',
    firstName: str(r.firstname),
    lastName: str(r.lastname),
    jobTitle: str(r.jobtitle),
    accountId: str(r._parentcustomerid_value),
    phone: str(r.telephone1),
    email: str(r.emailaddress1),
  };
}

const APPOINTMENT_STATE: Record<number, Activity['state']> = { 0: 'Open', 1: 'Completed', 2: 'Canceled', 3: 'Scheduled' };

/** Dataverse date-times come back in UTC; the screens show South African time, so they are rewritten as +02:00. */
export function toSast(v: unknown): string | null {
  if (typeof v !== 'string' || !v) return null;
  const t = Date.parse(v);
  if (Number.isNaN(t)) return null;
  return `${new Date(t + 2 * 3600_000).toISOString().slice(0, 19)}+02:00`;
}

export function mapAppointment(r: Row): Activity {
  return {
    id: String(r.activityid),
    kind: 'Appointment',
    subject: str(r.subject) ?? '(no subject)',
    location: str(r.location),
    start: toSast(r.scheduledstart) ?? '',
    end: toSast(r.scheduledend),
    ownerId: String(r._ownerid_value ?? ''),
    ownerName: formatted(r, '_ownerid_value') ?? '',
    regardingId: str(r._regardingobjectid_value),
    regardingName: formatted(r, '_regardingobjectid_value'),
    state: choice(APPOINTMENT_STATE, r.statecode) ?? 'Open',
    note: str(r.description),
    company: groupFromCategory(r.category),
  };
}

/** The company is kept in the activity's standard Category column, as the group's name. */
export function groupFromCategory(v: unknown): CompanyGroup | null {
  return GROUPS.find((g) => g === v) ?? null;
}

const PHONECALL_STATE: Record<number, Activity['state']> = { 0: 'Open', 1: 'Completed', 2: 'Canceled' };

/** Logged calls have only a completion time, so that stands in for the start. */
export function mapPhoneCall(r: Row): Activity {
  const start = toSast(r.scheduledstart) ?? toSast(r.actualend) ?? '';
  return {
    id: String(r.activityid),
    kind: 'Phone call',
    subject: str(r.subject) ?? '(no subject)',
    location: null,
    start,
    end: toSast(r.scheduledend) ?? (start || null),
    ownerId: String(r._ownerid_value ?? ''),
    ownerName: formatted(r, '_ownerid_value') ?? '',
    regardingId: str(r._regardingobjectid_value),
    regardingName: formatted(r, '_regardingobjectid_value'),
    state: choice(PHONECALL_STATE, r.statecode) ?? 'Open',
    note: str(r.description),
    company: groupFromCategory(r.category),
  };
}

export const activitySet = (a: Pick<Activity, 'kind'>): 'appointments' | 'phonecalls' => (a.kind === 'Phone call' ? 'phonecalls' : 'appointments');

/** The open status to use while a completed or canceled activity is changed: Free for appointments, Open for calls. */
export const REOPEN = { statecode: 0, statuscode: 1 } as const;

/** The columns to write when an activity is edited. Times are South African. */
export function activityEditBody(a: Activity, e: ActivityEdit): Record<string, unknown> {
  const start = `${e.date}T${e.start}:00+02:00`;
  const note = e.note.trim() || null;
  if (a.kind === 'Phone call') {
    return { subject: e.subject.trim(), scheduledstart: start, scheduledend: start, description: note, category: e.group, ...(a.state === 'Completed' ? { actualend: start } : {}) };
  }
  return { subject: e.subject.trim(), scheduledstart: start, scheduledend: `${e.endDate || e.date}T${e.end}:00+02:00`, location: e.location.trim() || null, description: note, category: e.group };
}

/** A new or changed contact. The account link is always written, since every contact belongs to a municipality or account. */
export function contactBody(d: ContactDraft): Record<string, unknown> {
  const t = (v: string) => v.trim() || null;
  return {
    firstname: t(d.firstName), lastname: d.lastName.trim(), jobtitle: t(d.jobTitle), telephone1: t(d.phone), emailaddress1: t(d.email),
    'parentcustomerid_account@odata.bind': `/accounts(${d.accountId})`,
  };
}

/**
 * The records to create for a logged activity. A visit or meeting is an appointment and a call is a phone call,
 * filed against the opportunity when one is chosen, otherwise the account. A follow-up is a new appointment at 09:00.
 */
export function logActivityRecords(req: LogActivityRequest, accountName: string, now: string): { entitySet: 'appointments' | 'phonecalls'; body: Record<string, unknown>; complete: Record<string, number> | null }[] {
  const regarding = req.opportunityId
    ? { 'regardingobjectid_opportunity_appointment@odata.bind': `/opportunities(${req.opportunityId})` }
    : { 'regardingobjectid_account_appointment@odata.bind': `/accounts(${req.accountId})` };
  const phoneRegarding = req.opportunityId
    ? { 'regardingobjectid_opportunity_phonecall@odata.bind': `/opportunities(${req.opportunityId})` }
    : { 'regardingobjectid_account_phonecall@odata.bind': `/accounts(${req.accountId})` };
  const out: ReturnType<typeof logActivityRecords> = [];
  if (req.kind === 'Call') {
    out.push({ entitySet: 'phonecalls', body: { subject: logSubject(req), description: req.note.trim(), category: req.group ?? null, directioncode: true, actualend: now, ...phoneRegarding }, complete: { statecode: 1, statuscode: 2 } });
  } else {
    out.push({ entitySet: 'appointments', body: { subject: logSubject(req), description: req.note.trim(), category: req.group ?? null, location: accountName, scheduledstart: now, scheduledend: now, ...regarding }, complete: { statecode: 1, statuscode: 3 } });
  }
  if (req.followUp) {
    out.push({ entitySet: 'appointments', body: { subject: `Follow up: ${accountName}`, category: req.group ?? null, location: accountName, scheduledstart: `${req.followUp}T09:00:00+02:00`, scheduledend: `${req.followUp}T10:00:00+02:00`, ...regarding }, complete: null });
  }
  return out;
}

/** The appointment to create for an activity booked from the calendar. */
export function planActivityBody(req: PlanActivityRequest, accountName: string): Record<string, unknown> {
  return {
    subject: `${req.kind}: ${req.subject.trim()}`,
    location: req.location.trim() || accountName,
    scheduledstart: `${req.date}T${req.start}:00+02:00`,
    scheduledend: `${req.endDate || req.date}T${req.end}:00+02:00`,
    category: req.group ?? null,
    ...(req.note.trim() ? { description: req.note.trim() } : {}),
    ...(req.opportunityId
      ? { 'regardingobjectid_opportunity_appointment@odata.bind': `/opportunities(${req.opportunityId})` }
      : { 'regardingobjectid_account_appointment@odata.bind': `/accounts(${req.accountId})` }),
  };
}

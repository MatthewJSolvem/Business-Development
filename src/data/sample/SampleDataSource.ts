import { COMPANIES, SALES_TYPES } from '../../domain/choices';
import { todayInSouthAfrica } from '../../domain/dates';
import { rand, shortDate } from '../../domain/format';
import { logSubject, type ActivityEdit, type LogActivityRequest, type PlanActivityRequest } from '../../domain/activityLog';
import { fullNameOf, type ContactDraft } from '../../domain/contacts';
import { RESPONSES } from '../../domain/coldCalling';
import type { Account, Activity, CallLog, CallReach, ChangeRecord, ColdCallTarget, Company, Contact, Contract, IsoDate, Opportunity, Person } from '../../domain/types';
import type { OpportunityDraft } from '../../domain/validation';
import type { CloseRequest, DataSource } from '../DataSource';

// Fictional sample data. Municipality names are real (agreed); every person,
// amount and deal is made up. Nothing here comes from the live CRM.

const PEOPLE: Person[] = [
  { id: 'u1', name: 'Thandi Naidoo' }, { id: 'u2', name: 'Lerato Mokoena' }, { id: 'u3', name: 'Johan Pretorius' },
  { id: 'u4', name: 'Karin van Wyk' }, { id: 'u5', name: 'Andre Botha' }, { id: 'u6', name: 'Bongani Zulu' }, { id: 'u7', name: 'Nadia Jacobs' },
];

const MUNICIPALITIES: [string, string, Account['level'], number, number][] = [
  ['Great Kei Local Municipality', 'Eastern Cape', 'Local', -32.58, 27.9], ['Enoch Mgijima Local Municipality', 'Eastern Cape', 'Local', -31.9, 26.88],
  ['Senqu Local Municipality', 'Eastern Cape', 'Local', -30.71, 27.22], ['Umzimvubu Local Municipality', 'Eastern Cape', 'Local', -30.81, 29.37],
  ['Buffalo City Metropolitan Municipality', 'Eastern Cape', 'Metro', -33.02, 27.91], ['Amathole District Municipality', 'Eastern Cape', 'District', -32.75, 27.45],
  ['Tokologo Local Municipality', 'Free State', 'Local', -28.67, 25.76], ['Mangaung Metropolitan Municipality', 'Free State', 'Metro', -29.12, 26.21],
  ['Matjhabeng Local Municipality', 'Free State', 'Local', -27.98, 26.73], ['City of Ekurhuleni Metropolitan Municipality', 'Gauteng', 'Metro', -26.22, 28.17],
  ['Emfuleni Local Municipality', 'Gauteng', 'Local', -26.7, 27.84], ['Msunduzi Local Municipality', 'KwaZulu-Natal', 'Local', -29.6, 30.38],
  ['uMhlathuze Local Municipality', 'KwaZulu-Natal', 'Local', -28.78, 32.04], ['Newcastle Local Municipality', 'KwaZulu-Natal', 'Local', -27.76, 29.93],
  ['Polokwane Local Municipality', 'Limpopo', 'Local', -23.9, 29.45], ['Thulamela Local Municipality', 'Limpopo', 'Local', -22.95, 30.48],
  ['City of Mbombela Local Municipality', 'Mpumalanga', 'Local', -25.47, 30.97], ['Steve Tshwete Local Municipality', 'Mpumalanga', 'Local', -25.77, 29.46],
  ['Rustenburg Local Municipality', 'North West', 'Local', -25.67, 27.24], ['JB Marks Local Municipality', 'North West', 'Local', -26.71, 27.1],
  ['Sol Plaatje Local Municipality', 'Northern Cape', 'Local', -28.74, 24.76], ['Dawid Kruiper Local Municipality', 'Northern Cape', 'Local', -28.45, 21.25],
  ['Drakenstein Local Municipality', 'Western Cape', 'Local', -33.73, 18.97], ['George Local Municipality', 'Western Cape', 'Local', -33.96, 22.46],
];

const DEALS = ['Billing system upgrade', 'Support SLA renewal', 'Asset verification', 'Hosted server', 'Financial system rollout',
  'Data centre support', 'Smart metering pilot', 'Licence renewal', 'Payroll service', 'Network refresh', 'Indigent register', 'Training programme'];

/** A small seeded random generator, so the sample data is the same on every load. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function addDays(iso: IsoDate, days: number): IsoDate {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

function endOfMonthOffset(today: IsoDate, monthOffset: number): IsoDate {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1 + monthOffset;
  return new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
}

export function buildSampleData(today: IsoDate, seed = 42) {
  const r = rng(seed);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const accounts: Account[] = MUNICIPALITIES.map(([name, province, level, latitude, longitude], i) => ({ id: `a${i + 1}`, name, province, level, demarcationCode: null, latitude, longitude }));
  const contacts: Contact[] = accounts.flatMap((a, i) => [
    { id: `c${i}m`, fullName: `Contact ${i + 1}A`, jobTitle: 'Municipal Manager', accountId: a.id, phone: '000 000 0000', email: `mm${i + 1}@example.org` },
    { id: `c${i}f`, fullName: `Contact ${i + 1}B`, jobTitle: 'Chief Financial Officer', accountId: a.id, phone: '000 000 0000', email: `cfo${i + 1}@example.org` },
  ]);
  const opportunities: Opportunity[] = [];
  for (let i = 0; i < 140; i++) {
    const acc = pick(accounts), owner = pick(PEOPLE);
    const company: Company = pick(COMPANIES);
    const offset = Math.floor(r() * 16) - 11; // from 11 months ago to 4 months ahead
    const expected = endOfMonthOffset(today, offset);
    const forecast = Math.round((80_000 + r() * 3_500_000) / 1000) * 1000;
    let state: Opportunity['state'] = 'Open', status: Opportunity['status'] = r() < 0.2 ? 'On Hold' : 'In Progress';
    let actual: number | null = null, actualClose: IsoDate | null = null;
    if (expected < today && r() < 0.8) {
      const x = r();
      actualClose = addDays(expected, Math.floor(r() * 40) - 25);
      if (actualClose > today) actualClose = today;
      if (x < 0.55) { state = 'Won'; status = 'Won'; actual = Math.round(forecast * (0.8 + r() * 0.35)); }
      else if (x < 0.9) { state = 'Lost'; status = 'Out-Sold'; }
      else { state = 'Lost'; status = 'Canceled'; }
    }
    const salesType = r() < 0.06 ? null : pick(SALES_TYPES);
    opportunities.push({
      id: `o${i + 1}`, name: `${acc.name.split(' ')[0]} ${pick(DEALS).toLowerCase()}`, clientId: acc.id, clientName: acc.name,
      company, salesType, state, status, ownerId: owner.id, ownerName: owner.name,
      forecast: r() < 0.04 ? null : forecast, actual, expectedCloseDate: r() < 0.03 ? null : expected, actualCloseDate: actualClose,
      proposalDeadline: salesType && ['Tender', 'Client - RFP', 'Direct - RFP'].includes(salesType) ? addDays(expected, -30) : null,
      rating: pick(['Hot', 'Warm', 'Cold', null] as const), description: null, createdOn: addDays(expected, -90),
    });
  }
  const activities: Activity[] = [];
  for (let d = -20; d <= 30; d++) {
    const day = addDays(today, d);
    const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    const n = Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const owner = pick(PEOPLE), acc = pick(accounts), hour = 8 + Math.floor(r() * 8);
      activities.push({
        id: `act${activities.length + 1}`, kind: 'Appointment', subject: pick(['Meeting with the CFO', 'Site visit', 'Proposal presentation', 'Contract review']),
        location: acc.name, start: `${day}T${String(hour).padStart(2, '0')}:00:00+02:00`, end: `${day}T${String(hour + 1).padStart(2, '0')}:00:00+02:00`,
        ownerId: owner.id, ownerName: owner.name, regardingId: acc.id, regardingName: acc.name, state: d < 0 ? 'Completed' : 'Scheduled',
      });
    }
  }
  // Contracts: one per won SLA deal (three-year term), plus some ending soon so renewals show up.
  const contracts: Contract[] = opportunities.filter((o) => o.status === 'Won' && o.salesType === 'SLA').map((o, i) => ({
    id: `k${i + 1}`, name: `${o.clientName.split(' ')[0]} support SLA`, number: `CT-${1000 + i}`, clientId: o.clientId, clientName: o.clientName,
    company: o.company, ownerId: o.ownerId, ownerName: o.ownerName, type: 'SLA', startDate: o.actualCloseDate, endDate: o.actualCloseDate ? addDays(o.actualCloseDate, 3 * 365) : null,
    value: o.actual, status: 'Active' as const, sourceOpportunityId: o.id, renewalOpportunityId: null,
  }));
  const soon = [-20, -3, 12, 28, 45, 59, 75, 88, 120, 150, 175, 240];
  soon.forEach((d, i) => {
    const acc = accounts[(i * 5) % accounts.length], owner = PEOPLE[i % PEOPLE.length];
    const end = addDays(today, d);
    contracts.push({
      id: `ks${i + 1}`, name: `${acc.name.split(' ')[0]} ${pick(['support SLA', 'licence', 'hosting'])}`, number: `CT-${2000 + i}`, clientId: acc.id, clientName: acc.name,
      company: pick(COMPANIES), ownerId: owner.id, ownerName: owner.name, type: pick(['SLA', 'Licence', 'Hosting']), startDate: addDays(end, -3 * 365), endDate: end,
      value: Math.round((150_000 + r() * 1_200_000) / 1000) * 1000,
      status: d < 0 ? 'Due for renewal' : d < 60 ? (i % 2 ? 'Renewal in progress' : 'Due for renewal') : 'Active', sourceOpportunityId: null, renewalOpportunityId: null,
    });
  });
  // Cold calling: every municipality is in the campaign; the ones the group already serves are marked and left out of the target.
  const EXISTING = ['Great Kei', 'Enoch Mgijima', 'Senqu', 'Tokologo'];
  const SUPPLIERS = ['Supplier A', 'Supplier B', 'Supplier C', null];
  const targets: ColdCallTarget[] = accounts.map((a) => ({
    accountId: a.id, municipality: a.name, province: a.province, level: a.level, incumbent: pick(SUPPLIERS),
    existingClientGroup: EXISTING.some((e) => a.name.startsWith(e)) ? 'Inzalo' : null, nextStep: null, followUp: null, callerName: null,
  }));
  const calls: CallLog[] = [];
  for (const t of targets.filter((x) => !x.existingClientGroup)) {
    if (r() < 0.15) continue; // not called yet
    const caller = pick(PEOPLE.slice(1));
    t.callerName = caller.name;
    const n = 1 + Math.floor(r() * 3);
    let day = -Math.floor(10 + r() * 70);
    for (let k = 0; k < n && day < 0; k++) {
      const x = r(), reached: CallReach = x < 0.35 ? 'No answer' : x < 0.6 ? 'Gatekeeper' : 'Decision-maker';
      const response = reached === 'Decision-maker' ? pick(RESPONSES) : reached === 'Gatekeeper' && r() < 0.5 ? 'Call back later' : null;
      calls.push({ id: `call${calls.length + 1}`, accountId: t.accountId, date: addDays(today, day), callerId: caller.id, callerName: caller.name, reached, response });
      t.nextStep = response === 'Interested - meeting booked' ? 'Hold the meeting' : response === 'Interested - send information' ? 'Send the brochure' : response === 'Call back later' || !response ? 'Call again' : null;
      t.followUp = t.nextStep ? addDays(today, day + 14) : null;
      day += 7 + Math.floor(r() * 21);
    }
  }
  // Change log: recent edits to sample deals, newest first.
  const FIELDS: [string, (o: Opportunity) => [string, string]][] = [
    ['Forecast amount', (o) => [rand(o.forecast ?? 100_000), rand(Math.round((o.forecast ?? 100_000) * 1.1 / 1000) * 1000)]],
    ['Expected close date', (o) => { const d = o.expectedCloseDate ?? today; return [shortDate(d), shortDate(addDays(d, 30))]; }],
    ['Status', () => ['In Progress', 'On Hold']],
  ];
  const changes: ChangeRecord[] = [];
  for (let i = 0; i < 60; i++) {
    const o = pick(opportunities), who = pick(PEOPLE), x = r();
    const when = `${addDays(today, -Math.floor(r() * 45))}T${String(8 + Math.floor(r() * 9)).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}:00+02:00`;
    if (x < 0.65) {
      const [field, f] = pick(FIELDS), [before, after] = f(o);
      changes.push({ id: `ch${i + 1}`, when, who: who.name, recordType: 'Opportunity', recordName: o.name, action: 'Edited', field, before, after });
    } else if (x < 0.85) changes.push({ id: `ch${i + 1}`, when, who: who.name, recordType: 'Opportunity', recordName: o.name, action: 'Created', field: null, before: null, after: null });
    else if (x < 0.95) changes.push({ id: `ch${i + 1}`, when, who: who.name, recordType: 'Opportunity', recordName: o.name, action: 'Closed', field: 'Status', before: 'In Progress', after: pick(['Won', 'Out-Sold']) });
    else changes.push({ id: `ch${i + 1}`, when, who: who.name, recordType: 'Contact', recordName: `Contact ${1 + Math.floor(r() * 40)}A`, action: 'Edited', field: 'Phone', before: '000 000 0000', after: '000 000 0001' });
  }
  changes.sort((a, b) => (a.when < b.when ? 1 : -1));
  return { people: PEOPLE, accounts, contacts, opportunities, activities, contracts, targets, calls, changes };
}

function contactFields(d: ContactDraft): Omit<Contact, 'id'> {
  const t = (v: string) => v.trim() || null;
  return { fullName: fullNameOf(d), firstName: t(d.firstName), lastName: t(d.lastName), jobTitle: t(d.jobTitle), accountId: d.accountId, phone: t(d.phone), email: t(d.email) };
}

/** Serves fictional data from memory. Changes last until the page is reloaded. */
export class SampleDataSource implements DataSource {
  readonly kind = 'sample' as const;
  private readonly data: ReturnType<typeof buildSampleData>;
  private nextId = 1000;

  constructor(private readonly today: IsoDate = todayInSouthAfrica(), private readonly me: Person = PEOPLE[0]) {
    this.data = buildSampleData(today);
  }

  async currentUser() { return this.me; }
  async listOpportunities() { return this.data.opportunities.map((o) => ({ ...o })); }
  async listAccounts() { return [...this.data.accounts]; }
  async listContracts() { return this.data.contracts.map((c) => ({ ...c })); }
  async listContacts() { return [...this.data.contacts]; }
  async listColdCalling() { return { targets: this.data.targets.map((t) => ({ ...t })), calls: [...this.data.calls] }; }
  async listChanges() { return [...this.data.changes]; }
  async listActivities(from: IsoDate, to: IsoDate) {
    return this.data.activities.filter((a) => a.start.slice(0, 10) >= from && a.start.slice(0, 10) < to);
  }

  async logActivity(req: LogActivityRequest): Promise<Activity[]> {
    const acc = this.data.accounts.find((a) => a.id === req.accountId);
    const opp = req.opportunityId ? this.find(req.opportunityId) : null;
    const now = `${this.today}T${new Date().toISOString().slice(11, 16)}:00+02:00`;
    const base = { company: req.group ?? null, ownerId: this.me.id, ownerName: this.me.name, location: acc?.name ?? null, regardingId: opp?.id ?? req.accountId, regardingName: opp?.name ?? acc?.name ?? null };
    const made: Activity[] = [{ ...base, id: `act${this.nextId++}`, kind: req.kind === 'Call' ? 'Phone call' : 'Appointment', subject: logSubject(req), start: now, end: now, state: 'Completed' }];
    if (req.followUp) made.push({ ...base, id: `act${this.nextId++}`, kind: 'Appointment', subject: `Follow up: ${acc?.name ?? ''}`, start: `${req.followUp}T09:00:00+02:00`, end: `${req.followUp}T10:00:00+02:00`, state: 'Scheduled' });
    this.data.activities.push(...made);
    return made;
  }

  async lastActivity(since: IsoDate, today: IsoDate): Promise<Record<string, IsoDate>> {
    const out: Record<string, IsoDate> = {};
    for (const a of this.data.activities) {
      const d = a.start.slice(0, 10);
      if (d >= since && d <= today && (!out[a.ownerId] || d > out[a.ownerId])) out[a.ownerId] = d;
    }
    return out;
  }

  async planActivity(req: PlanActivityRequest): Promise<Activity> {
    const acc = this.data.accounts.find((a) => a.id === req.accountId);
    const opp = req.opportunityId ? this.find(req.opportunityId) : null;
    const a: Activity = {
      id: `act${this.nextId++}`, kind: 'Appointment', subject: `${req.kind}: ${req.subject.trim()}`, location: req.location.trim() || acc?.name || null,
      start: `${req.date}T${req.start}:00+02:00`, end: `${req.endDate || req.date}T${req.end}:00+02:00`, ownerId: this.me.id, ownerName: this.me.name, company: req.group ?? null,
      regardingId: opp?.id ?? req.accountId, regardingName: opp?.name ?? acc?.name ?? null, state: 'Scheduled',
    };
    this.data.activities.push(a);
    return { ...a };
  }

  async createOpportunity(d: OpportunityDraft): Promise<Opportunity> {
    const acc = this.data.accounts.find((a) => a.id === d.clientId);
    const o: Opportunity = {
      id: `o${this.nextId++}`, name: d.name.trim(), clientId: d.clientId, clientName: acc?.name ?? '', company: d.company, salesType: d.salesType,
      state: 'Open', status: d.status, ownerId: this.me.id, ownerName: this.me.name, forecast: d.forecast, actual: null,
      expectedCloseDate: d.expectedCloseDate, actualCloseDate: null, proposalDeadline: d.proposalDeadline, rating: d.rating,
      description: d.description.trim() || null, createdOn: this.today,
    };
    this.data.opportunities.unshift(o);
    return { ...o };
  }

  async updateOpportunity(id: string, d: OpportunityDraft): Promise<Opportunity> {
    const o = this.find(id);
    const acc = this.data.accounts.find((a) => a.id === d.clientId);
    Object.assign(o, {
      name: d.name.trim(), clientId: d.clientId, clientName: acc?.name ?? o.clientName, company: d.company, salesType: d.salesType, status: d.status,
      forecast: d.forecast, expectedCloseDate: d.expectedCloseDate, proposalDeadline: d.proposalDeadline, rating: d.rating, description: d.description.trim() || null,
    });
    return { ...o };
  }

  async closeOpportunity(id: string, req: CloseRequest): Promise<void> {
    const o = this.find(id);
    o.state = req.outcome === 'Won' ? 'Won' : 'Lost';
    o.status = req.outcome;
    o.actual = req.outcome === 'Won' ? req.finalPrice : null;
    o.actualCloseDate = req.closeDate;
  }

  async createContact(d: ContactDraft): Promise<Contact> {
    const c: Contact = { id: `c${this.nextId++}`, ...contactFields(d) };
    this.data.contacts.push(c);
    return { ...c };
  }

  async updateContact(id: string, d: ContactDraft): Promise<Contact> {
    const c = this.data.contacts.find((x) => x.id === id);
    if (!c) throw new Error(`No contact ${id}`);
    Object.assign(c, contactFields(d));
    return { ...c };
  }

  async updateActivity(a: Activity, e: ActivityEdit): Promise<void> {
    const x = this.data.activities.find((y) => y.id === a.id);
    if (!x) throw new Error(`No activity ${a.id}`);
    Object.assign(x, {
      subject: e.subject.trim(), start: `${e.date}T${e.start}:00+02:00`, end: x.kind === 'Appointment' ? `${e.endDate || e.date}T${e.end}:00+02:00` : `${e.date}T${e.start}:00+02:00`, company: e.group,
      location: x.kind === 'Appointment' ? e.location.trim() || null : x.location, note: e.note.trim() || null,
    });
  }

  async deleteActivity(a: Activity): Promise<void> {
    const i = this.data.activities.findIndex((y) => y.id === a.id);
    if (i < 0) throw new Error(`No activity ${a.id}`);
    this.data.activities.splice(i, 1);
  }

  private find(id: string): Opportunity {
    const o = this.data.opportunities.find((x) => x.id === id);
    if (!o) throw new Error(`No opportunity ${id}`);
    return o;
  }
}

import { addDays as addDaysIso } from '../../domain/dates';
import type { Account, Activity, Contact, CallLog, ChangeRecord, ColdCallTarget, Contract, IsoDate, Opportunity, Person } from '../../domain/types';
import type { OpportunityDraft } from '../../domain/validation';
import type { CloseRequest, DataSource } from '../DataSource';
import type { LogActivityRequest, PlanActivityRequest } from '../../domain/activityLog';
import { hasAdminRole } from '../../domain/permissions';
import { DataverseClient, DataverseError } from './client';
import { COLD_CALL, COLD_CALL_SELECT, mapColdCalling } from './coldCalling';
import {
  ACCOUNT_COLUMNS, APPOINTMENT_COLUMNS, CONTACT_COLUMNS, OPPORTUNITY_COLUMNS,
  logActivityRecords, planActivityBody, mapAccount, toIsoDate, mapAppointment, mapContact, mapOpportunity, opportunityBody,
} from './mapping';

const sel = (cols: readonly string[]) => cols.join(',');
const OPP_SELECT = sel(OPPORTUNITY_COLUMNS);

/** Reads and writes Dataverse as the signed-in user, so their security roles and the audit history apply. */
export class DataverseDataSource implements DataSource {
  readonly kind = 'dataverse' as const;
  constructor(private readonly client: DataverseClient, private readonly adminRoles: string[] = []) {}

  async currentUser(): Promise<Person> {
    const who = await this.client.get<{ UserId: string }>('WhoAmI');
    const user = await this.client.get<{ systemuserid: string; fullname: string }>(`systemusers(${who.UserId})?$select=systemuserid,fullname`);
    // Roles given to the user directly. Roles that come only through a team are not counted.
    const roles = await this.client.get<{ value: { name: string }[] }>(`systemusers(${who.UserId})/systemuserroles_association?$select=name`);
    return { id: user.systemuserid, name: user.fullname, isAdmin: hasAdminRole(roles.value.map((r) => r.name), this.adminRoles) };
  }

  async listOpportunities(): Promise<Opportunity[]> {
    return (await this.client.getAll(`opportunities?$select=${OPP_SELECT}&$orderby=estimatedclosedate desc`)).map(mapOpportunity);
  }

  async createOpportunity(draft: OpportunityDraft): Promise<Opportunity> {
    return mapOpportunity(await this.client.create('opportunities', opportunityBody(draft), OPP_SELECT));
  }

  async updateOpportunity(id: string, draft: OpportunityDraft): Promise<Opportunity> {
    const body = opportunityBody(draft);
    // Keep the deadline's time (e.g. 11:00) when the day hasn't changed, instead of resetting it to midday.
    const now = await this.client.get<Record<string, unknown>>(`opportunities(${id})?$select=cra0c_proposalsubmissiondeadline`);
    if (toIsoDate(now.cra0c_proposalsubmissiondeadline) === draft.proposalDeadline) delete body.cra0c_proposalsubmissiondeadline;
    return mapOpportunity(await this.client.update('opportunities', id, body, OPP_SELECT));
  }

  /** Closing goes through the WinOpportunity and LoseOpportunity actions, which write an opportunity close record. */
  async closeOpportunity(id: string, req: CloseRequest): Promise<void> {
    const close = {
      '@odata.type': 'Microsoft.Dynamics.CRM.opportunityclose',
      subject: req.outcome === 'Won' ? 'Won' : `Lost (${req.outcome})`,
      'opportunityid@odata.bind': `/opportunities(${id})`,
      actualrevenue: req.finalPrice,
      actualend: `${req.closeDate}T12:00:00+02:00`, // a date-time column: midday SA time keeps the day in every time zone
      ...(req.winner ? { description: `Won by: ${req.winner}` } : {}),
    };
    if (req.outcome === 'Won') await this.client.action('WinOpportunity', { Status: 3, OpportunityClose: close });
    else await this.client.action('LoseOpportunity', { Status: req.outcome === 'Canceled' ? 4 : 5, OpportunityClose: close });
  }

  async listAccounts(): Promise<Account[]> {
    return (await this.client.getAll(`accounts?$select=${sel(ACCOUNT_COLUMNS)}&$filter=statecode eq 0&$orderby=name`)).map(mapAccount);
  }

  async listContacts(): Promise<Contact[]> {
    return (await this.client.getAll(`contacts?$select=${sel(CONTACT_COLUMNS)}&$filter=statecode eq 0&$orderby=fullname`)).map(mapContact);
  }

  async listActivities(from: IsoDate, to: IsoDate): Promise<Activity[]> {
    const filter = `scheduledstart ge ${from}T00:00:00Z and scheduledstart lt ${to}T00:00:00Z`;
    return (await this.client.getAll(`appointments?$select=${sel(APPOINTMENT_COLUMNS)}&$filter=${encodeURIComponent(filter)}&$orderby=scheduledstart`)).map(mapAppointment);
  }

  /**
   * The contract table is approved but not created yet, so its name and columns are unknown.
   * Until it exists the platform shows no contracts; see docs/setup.md.
   */
  async logActivity(req: LogActivityRequest): Promise<Activity[]> {
    const account = await this.client.get<{ name: string }>(`accounts(${req.accountId})?$select=name`);
    const created: Activity[] = [];
    for (const r of logActivityRecords(req, account.name, new Date().toISOString())) {
      const row = await this.client.create<{ activityid: string }>(r.entitySet, r.body, 'activityid');
      if (r.complete) await this.client.update(r.entitySet, row.activityid, r.complete, 'activityid');
      if (r.entitySet === 'appointments') {
        created.push(mapAppointment(await this.client.get(`appointments(${row.activityid})?$select=${sel(APPOINTMENT_COLUMNS)}`)));
      }
    }
    return created;
  }

  async lastActivity(since: IsoDate, today: IsoDate): Promise<Record<string, IsoDate>> {
    const until = `${addDaysIso(today, 1)}T00:00:00Z`, from = `${since}T00:00:00Z`;
    const queries: [string, string][] = [
      // Completed activities of every kind, on the day they were completed.
      [`activitypointers?$apply=filter(statecode eq 1 and actualend ge ${from} and actualend lt ${until})/groupby((_ownerid_value),aggregate(actualend with max as last))`, '_ownerid_value'],
      // Appointments and other activities that were due by today, even if nobody marked them complete.
      [`activitypointers?$apply=filter(scheduledstart ge ${from} and scheduledstart lt ${until})/groupby((_ownerid_value),aggregate(scheduledstart with max as last))`, '_ownerid_value'],
      // Changes people made to opportunities.
      [`opportunities?$apply=filter(modifiedon ge ${from} and modifiedon lt ${until})/groupby((_modifiedby_value),aggregate(modifiedon with max as last))`, '_modifiedby_value'],
    ];
    const out: Record<string, IsoDate> = {};
    for (const [q, key] of queries) {
      for (const r of await this.client.getAll<Record<string, unknown>>(q)) {
        const who = String(r[key] ?? ''), day = toIsoDate(r.last);
        if (who && day && day <= today && (!out[who] || day > out[who])) out[who] = day;
      }
    }
    return out;
  }

  async planActivity(req: PlanActivityRequest): Promise<Activity> {
    const account = await this.client.get<{ name: string }>(`accounts(${req.accountId})?$select=name`);
    return mapAppointment(await this.client.create('appointments', planActivityBody(req, account.name), sel(APPOINTMENT_COLUMNS)));
  }

  async listContracts(): Promise<Contract[]> {
    return [];
  }

  /** Reads the Cold Call Target table. Empty, rather than an error, until the table exists. */
  async listColdCalling(): Promise<{ targets: ColdCallTarget[]; calls: CallLog[] }> {
    let rows: Record<string, unknown>[];
    try {
      rows = await this.client.getAll(`${COLD_CALL.entitySet}?$select=${COLD_CALL_SELECT}`);
    } catch (e) {
      if (e instanceof DataverseError && e.status === 404) return { targets: [], calls: [] };
      throw e;
    }
    return mapColdCalling(rows, await this.listAccounts());
  }

  /** Reading the audit history needs auditing switched on and a role that can read it (see docs/setup.md). */
  async listChanges(): Promise<ChangeRecord[]> {
    return [];
  }
}

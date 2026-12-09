import type { ActivityEdit, LogActivityRequest, PlanActivityRequest } from '../domain/activityLog';
import type { ContactDraft } from '../domain/contacts';
import type { Activity, IsoDate } from '../domain/types';
import type { OpportunityDraft } from '../domain/validation';
import type { CloseRequest, DataSource } from './DataSource';

export const READ_ONLY_MESSAGE = 'Saving is switched off while the live connection is being tested. Nothing was changed.';

/** Live data with every save refused, for the first test against production. */
export class ReadOnlyDataSource implements DataSource {
  readonly kind = 'dataverse' as const;
  readonly readOnly = true;
  constructor(private readonly inner: DataSource) {}
  currentUser() { return this.inner.currentUser(); }
  listOpportunities() { return this.inner.listOpportunities(); }
  listAccounts() { return this.inner.listAccounts(); }
  listContacts() { return this.inner.listContacts(); }
  listActivities(from: IsoDate, to: IsoDate) { return this.inner.listActivities(from, to); }
  listContracts() { return this.inner.listContracts(); }
  lastActivity(since: IsoDate, today: IsoDate) { return this.inner.lastActivity(since, today); }
  listColdCalling() { return this.inner.listColdCalling(); }
  listChanges() { return this.inner.listChanges(); }
  private refuse(): never { throw new Error(READ_ONLY_MESSAGE); }
  async createOpportunity(_d: OpportunityDraft): Promise<never> { this.refuse(); }
  async updateOpportunity(_id: string, _d: OpportunityDraft): Promise<never> { this.refuse(); }
  async closeOpportunity(_id: string, _r: CloseRequest): Promise<never> { this.refuse(); }
  async logActivity(_r: LogActivityRequest): Promise<never> { this.refuse(); }
  async planActivity(_r: PlanActivityRequest): Promise<never> { this.refuse(); }
  async createContact(_d: ContactDraft): Promise<never> { this.refuse(); }
  async updateContact(_id: string, _d: ContactDraft): Promise<never> { this.refuse(); }
  async updateActivity(_a: Activity, _e: ActivityEdit): Promise<never> { this.refuse(); }
  async deleteActivity(_a: Activity): Promise<never> { this.refuse(); }
}

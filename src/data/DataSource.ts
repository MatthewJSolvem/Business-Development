import type { Account, Activity, CallLog, ChangeRecord, ColdCallTarget, Contact, Contract, IsoDate, Opportunity, Person } from '../domain/types';
import type { ActivityEdit, LogActivityRequest, PlanActivityRequest } from '../domain/activityLog';
import type { ContactDraft } from '../domain/contacts';
import type { OpportunityDraft } from '../domain/validation';

export interface CloseRequest {
  outcome: 'Won' | 'Canceled' | 'Out-Sold';
  /** Final price in rand: the actual amount when won, the winning price when lost. */
  finalPrice: number;
  closeDate: IsoDate;
  /** Who won it, when lost. */
  winner?: string;
}

/**
 * Everything the screens read and write goes through this interface.
 * SampleDataSource serves fictional data until the app registration is done;
 * DataverseDataSource talks to the Dataverse Web API as the signed-in user.
 */
export interface DataSource {
  readonly kind: 'sample' | 'dataverse';
  /** True in read-only live mode: every save is refused. */
  readonly readOnly?: boolean;
  currentUser(): Promise<Person>;
  listOpportunities(): Promise<Opportunity[]>;
  createOpportunity(draft: OpportunityDraft): Promise<Opportunity>;
  updateOpportunity(id: string, draft: OpportunityDraft): Promise<Opportunity>;
  closeOpportunity(id: string, req: CloseRequest): Promise<void>;
  listAccounts(): Promise<Account[]>;
  listContacts(): Promise<Contact[]>;
  listActivities(from: IsoDate, to: IsoDate): Promise<Activity[]>;
  /**
   * The last day each person did something, since the given day: completed or past activities of any kind they own
   * (appointments, calls, emails, tasks) and changes they made to opportunities. Keyed by user id.
   */
  lastActivity(since: IsoDate, today: IsoDate): Promise<Record<string, IsoDate>>;
  /** Logs a visit, call or meeting that just happened (and books the follow-up, when given). Returns what was created. */
  logActivity(req: LogActivityRequest): Promise<Activity[]>;
  /** Books a visit, call or meeting ahead, as a scheduled appointment. */
  planActivity(req: PlanActivityRequest): Promise<Activity>;
  createContact(draft: ContactDraft): Promise<Contact>;
  updateContact(id: string, draft: ContactDraft): Promise<Contact>;
  /** Changes an activity's subject, time, place or notes. Completed activities are reopened, changed and completed again. */
  updateActivity(activity: Activity, edit: ActivityEdit): Promise<void>;
  /** Deletes an activity for good. */
  deleteActivity(activity: Activity): Promise<void>;
  /** Contracts from the new contract table. Empty until that table exists in Dataverse. */
  listContracts(): Promise<Contract[]>;
  /** The single cold-calling campaign. Empty until its Dataverse columns are agreed. */
  listColdCalling(): Promise<{ targets: ColdCallTarget[]; calls: CallLog[] }>;
  /** Saved changes, newest first, for Administration > Change log. Empty until auditing is set up. */
  listChanges(): Promise<ChangeRecord[]>;
}

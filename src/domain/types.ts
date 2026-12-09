/** Companies as they appear in the Dataverse choice column cra0c_inzalodivision. */
export type Company =
  | 'Inzalo EMS' | 'Inzalo ITS' | 'Inzalo UMS' | 'Inzalo Pay' | 'R-Data' | 'Inzalo SDC'
  | 'Inzalo PMS' | 'Solvem' | 'Assets' | 'BI' | 'PRM';

export type CompanyGroup = 'Inzalo' | 'R-Data' | 'Solvem';

/** Sales type, stored in Dataverse as purchaseprocess (Power BI: purchaseprocessname). */
export type SalesType = 'Client - RFQ' | 'Client - RFP' | 'Tender' | 'Direct - RFQ' | 'Direct - RFP' | 'SLA';

export type OpportunityState = 'Open' | 'Won' | 'Lost';
export type OpportunityStatus = 'In Progress' | 'On Hold' | 'Won' | 'Canceled' | 'Out-Sold';
export type Rating = 'Hot' | 'Warm' | 'Cold';

/** A date with no time, as YYYY-MM-DD. Kept as text so time zones never shift a day. */
export type IsoDate = string;

export interface Opportunity {
  id: string;
  name: string;
  clientId: string | null;
  clientName: string;
  company: Company | null;
  salesType: SalesType | null;
  state: OpportunityState;
  status: OpportunityStatus;
  ownerId: string;
  ownerName: string;
  /** Forecast amount in rand. Null when not filled in. */
  forecast: number | null;
  /** Actual amount in rand, for won deals. */
  actual: number | null;
  expectedCloseDate: IsoDate | null;
  actualCloseDate: IsoDate | null;
  proposalDeadline: IsoDate | null;
  rating: Rating | null;
  description: string | null;
  createdOn: IsoDate;
}

export interface Account {
  id: string;
  name: string;
  province: string | null;
  level: 'Metro' | 'District' | 'Local' | null;
  demarcationCode: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface Contact {
  id: string;
  fullName: string;
  firstName?: string | null;
  lastName?: string | null;
  jobTitle: string | null;
  accountId: string | null;
  phone: string | null;
  email: string | null;
}

export interface Activity {
  id: string;
  kind: 'Appointment' | 'Phone call' | 'Task' | 'Email';
  subject: string;
  location: string | null;
  start: string;
  end: string | null;
  ownerId: string;
  ownerName: string;
  regardingId: string | null;
  regardingName: string | null;
  state: 'Open' | 'Completed' | 'Canceled' | 'Scheduled';
  /** The activity's description. */
  note?: string | null;
  /** The company chosen when it was logged (the Category column), when it is one of the groups. */
  company?: CompanyGroup | null;
}

export interface Person {
  id: string;
  name: string;
  /** Admins can edit and close other people's opportunities. */
  isAdmin?: boolean;
}

export type ContractStatus = 'Active' | 'Due for renewal' | 'Renewal in progress' | 'Renewed' | 'Not renewed' | 'Expired';

/** A contract in the new Dataverse contract table (approved; columns proposed in the specification). */
export interface Contract {
  id: string;
  name: string;
  number: string | null;
  clientId: string | null;
  clientName: string;
  company: Company | null;
  ownerId: string;
  ownerName: string;
  type: string | null;
  startDate: IsoDate | null;
  endDate: IsoDate | null;
  value: number | null;
  status: ContractStatus;
  sourceOpportunityId: string | null;
  renewalOpportunityId: string | null;
}

export type CallReach = 'Decision-maker' | 'Gatekeeper' | 'No answer';
export type CallResponse = 'Interested - meeting booked' | 'Interested - send information' | 'Call back later' | 'Not interested' | 'Already has a supplier';

/** One municipality in the cold-calling campaign (one campaign only). */
export interface ColdCallTarget {
  accountId: string;
  municipality: string;
  province: string | null;
  level: Account['level'];
  incumbent: string | null;
  /** Set when one of the group's companies already serves it; those are not targets. */
  existingClientGroup: CompanyGroup | null;
  nextStep: string | null;
  followUp: IsoDate | null;
  callerName: string | null;
}

export interface CallLog {
  id: string;
  accountId: string;
  date: IsoDate;
  callerId: string;
  callerName: string;
  reached: CallReach;
  response: CallResponse | null;
}

/** One saved change, from the Dataverse audit history. */
export interface ChangeRecord {
  id: string;
  when: string;
  who: string;
  recordType: 'Opportunity' | 'Account' | 'Contact' | 'Contract';
  recordName: string;
  action: 'Created' | 'Edited' | 'Closed' | 'Deleted';
  field: string | null;
  before: string | null;
  after: string | null;
}

/** Companies as they appear in the Dataverse choice column cra0c_inzalodivision. */
export type Company =
  | 'Inzalo EMS' | 'Inzalo ITS' | 'Inzalo UMS' | 'Inzalo Pay' | 'R-Data' | 'Inzalo SDC'
  | 'Inzalo PMS' | 'Solvem' | 'Assets' | 'BI' | 'PRM';

export type CompanyGroup = 'Inzalo' | 'R-Data' | 'Solvem';

/** Sales type, stored in Dataverse as purchaseprocess (Power BI: purchaseprocessname). */
export type SalesType = 'Client RFQ' | 'Client RFP' | 'Tender' | 'Direct RFQ' | 'Direct RFP' | 'SLA';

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
}

export interface Contact {
  id: string;
  fullName: string;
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
}

export interface Person {
  id: string;
  name: string;
}

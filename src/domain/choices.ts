import type { Company, OpportunityState, OpportunityStatus, Rating, SalesType } from './types';

// Choice values copied from the Dataverse review in the specification.
// tests/dataverse checks these against the live metadata once a connection exists.

export const SALES_TYPE_CODES: Record<number, SalesType> = {
  484340000: 'Client - RFQ',
  484340001: 'Client - RFP',
  484340002: 'Tender',
  484340003: 'Direct - RFQ',
  484340004: 'Direct - RFP',
  484340005: 'SLA',
};

export const COMPANY_CODES: Record<number, Company> = {
  484340000: 'Inzalo EMS',
  484340001: 'Inzalo ITS',
  484340002: 'Inzalo UMS',
  484340003: 'Inzalo Pay',
  484340004: 'R-Data',
  484340005: 'Inzalo SDC',
  484340006: 'Inzalo PMS',
  484340007: 'Solvem',
  484340008: 'Assets',
  484340009: 'BI',
  484340010: 'PRM',
};

export const OPPORTUNITY_STATE_CODES: Record<number, OpportunityState> = { 0: 'Open', 1: 'Won', 2: 'Lost' };

export const OPPORTUNITY_STATUS_CODES: Record<number, OpportunityStatus> = {
  1: 'In Progress',
  2: 'On Hold',
  3: 'Won',
  4: 'Canceled',
  5: 'Out-Sold',
};

export const RATING_CODES: Record<number, Rating> = { 1: 'Hot', 2: 'Warm', 3: 'Cold' };

export const SALES_TYPES = Object.values(SALES_TYPE_CODES);
export const COMPANIES = Object.values(COMPANY_CODES);

export function codeFor<T extends string>(table: Record<number, T>, value: T): number {
  const hit = Object.entries(table).find(([, v]) => v === value);
  if (!hit) throw new Error(`No choice code for "${value}"`);
  return Number(hit[0]);
}

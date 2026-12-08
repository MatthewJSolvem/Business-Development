import type { Company, IsoDate, Rating, SalesType } from './types';

export interface OpportunityDraft {
  name: string;
  clientId: string | null;
  company: Company | null;
  salesType: SalesType | null;
  forecast: number | null;
  expectedCloseDate: IsoDate | null;
  proposalDeadline: IsoDate | null;
  status: 'In Progress' | 'On Hold';
  rating: Rating | null;
  description: string;
}

export type DraftErrors = Partial<Record<keyof OpportunityDraft, string>>;

/** Sales types that need a proposal submission deadline (specification, confirmed). */
export const NEEDS_DEADLINE: SalesType[] = ['Tender', 'Client - RFP', 'Direct - RFP'];

/**
 * The platform enforces required fields itself, because data written straight to Dataverse
 * through the Web API is not checked for them.
 */
export function validateDraft(d: OpportunityDraft): DraftErrors {
  const e: DraftErrors = {};
  if (!d.name.trim()) e.name = 'Enter the opportunity name.';
  if (!d.clientId) e.clientId = 'Choose the client.';
  if (!d.company) e.company = 'Choose the company.';
  if (!d.salesType) e.salesType = 'Choose the sales type.';
  if (d.forecast === null || Number.isNaN(d.forecast)) e.forecast = 'Enter the forecast amount.';
  else if (d.forecast <= 0) e.forecast = 'The forecast amount must be more than zero.';
  if (!d.expectedCloseDate) e.expectedCloseDate = 'Choose the expected close date.';
  if (d.salesType && NEEDS_DEADLINE.includes(d.salesType) && !d.proposalDeadline)
    e.proposalDeadline = `A proposal submission deadline is required for ${d.salesType}.`;
  return e;
}

export function emptyDraft(): OpportunityDraft {
  return { name: '', clientId: null, company: null, salesType: null, forecast: null, expectedCloseDate: null, proposalDeadline: null, status: 'In Progress', rating: null, description: '' };
}

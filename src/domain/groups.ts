import type { Company, CompanyGroup } from './types';

// Agreed 2026-12-08: every Inzalo unit, plus Assets, BI and PRM, rolls up to Inzalo.
// R-Data and Solvem are their own groups.
// Note: the Power BI formula spells "InzaloPay" without a space, so Inzalo Pay fell
// outside Inzalo there. This mapping uses the Dataverse label and fixes that.
const GROUP: Record<Company, CompanyGroup> = {
  'Inzalo EMS': 'Inzalo',
  'Inzalo ITS': 'Inzalo',
  'Inzalo UMS': 'Inzalo',
  'Inzalo Pay': 'Inzalo',
  'Inzalo SDC': 'Inzalo',
  'Inzalo PMS': 'Inzalo',
  Assets: 'Inzalo',
  BI: 'Inzalo',
  PRM: 'Inzalo',
  'R-Data': 'R-Data',
  Solvem: 'Solvem',
};

export const GROUP_COLOURS: Record<CompanyGroup, string> = {
  Inzalo: '#1D4ED8',
  'R-Data': '#B91C1C',
  Solvem: '#F97316',
};

export function groupOf(company: Company | null): CompanyGroup | null {
  return company ? GROUP[company] : null;
}

export const GROUPS: CompanyGroup[] = ['Inzalo', 'R-Data', 'Solvem'];

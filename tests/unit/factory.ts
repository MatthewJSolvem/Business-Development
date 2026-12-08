import type { Opportunity } from '../../src/domain/types';

export function opp(over: Partial<Opportunity> = {}): Opportunity {
  return {
    id: 'x', name: 'Deal', clientId: 'a1', clientName: 'Client', company: 'Inzalo EMS', salesType: 'Tender',
    state: 'Open', status: 'In Progress', ownerId: 'u1', ownerName: 'Owner', forecast: 100, actual: null,
    expectedCloseDate: '2026-11-30', actualCloseDate: null, proposalDeadline: null, rating: null, description: null, createdOn: '2026-01-01',
    ...over,
  };
}
export const won = (over: Partial<Opportunity> = {}) => opp({ state: 'Won', status: 'Won', ...over });
export const outSold = (over: Partial<Opportunity> = {}) => opp({ state: 'Lost', status: 'Out-Sold', ...over });
export const canceled = (over: Partial<Opportunity> = {}) => opp({ state: 'Lost', status: 'Canceled', ...over });

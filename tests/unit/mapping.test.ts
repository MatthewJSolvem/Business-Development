import { describe, expect, it } from 'vitest';
import page1 from '../fixtures/opportunities-page1.json';
import page2 from '../fixtures/opportunities-page2.json';
import { mapOpportunity, opportunityBody, toIsoDate } from '../../src/data/dataverse/mapping';
import { emptyDraft } from '../../src/domain/validation';

describe('mapping Dataverse opportunities', () => {
  it('maps choice codes, lookups and formatted names', () => {
    const o = mapOpportunity(page1.value[0]);
    expect(o).toMatchObject({
      id: '11111111-1111-1111-1111-111111111111', clientName: 'Great Kei Local Municipality', company: 'Inzalo Pay',
      salesType: 'Tender', state: 'Open', status: 'On Hold', ownerName: 'Sample Owner', forecast: 1240000, actual: null,
      expectedCloseDate: '2027-01-31', rating: 'Warm', description: null,
    });
  });

  it('moves date-times to South African time before taking the day', () => {
    expect(mapOpportunity(page1.value[0]).proposalDeadline).toBe('2026-12-31');
    expect(toIsoDate('2026-12-31T22:30:00Z')).toBe('2027-01-01');
    expect(toIsoDate('2026-12-31')).toBe('2026-12-31');
  });

  it('maps a won deal with its actual amount', () => {
    expect(mapOpportunity(page2.value[0])).toMatchObject({ company: 'Solvem', salesType: 'SLA', state: 'Won', status: 'Won', actual: 860000, actualCloseDate: '2026-03-28' });
  });

  it('leaves unknown or missing codes empty instead of guessing', () => {
    const o = mapOpportunity(page2.value[1]);
    expect(o).toMatchObject({ company: null, salesType: null, forecast: null, state: 'Lost', status: 'Out-Sold', clientName: '' });
  });
});

describe('building the body for Dataverse', () => {
  it('writes choice codes and binds the client account', () => {
    const body = opportunityBody({ ...emptyDraft(), name: ' Deal ', clientId: 'acc-1', company: 'R-Data', salesType: 'Client RFP', forecast: 500, expectedCloseDate: '2027-02-28', proposalDeadline: '2027-01-15', status: 'On Hold', rating: 'Hot' });
    expect(body).toEqual({
      name: 'Deal', 'customerid_account@odata.bind': '/accounts(acc-1)', cra0c_inzalodivision: 484340004, purchaseprocess: 484340001,
      estimatedvalue: 500, estimatedclosedate: '2027-02-28', cra0c_proposalsubmissiondeadline: '2027-01-15', opportunityratingcode: 1,
      description: null, statuscode: 2,
    });
  });
});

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
    const body = opportunityBody({ ...emptyDraft(), name: ' Deal ', clientId: 'acc-1', company: 'R-Data', salesType: 'Client - RFP', forecast: 500, expectedCloseDate: '2027-02-28', proposalDeadline: '2027-01-15', status: 'On Hold', rating: 'Hot' });
    expect(body).toEqual({
      name: 'Deal', 'customerid_account@odata.bind': '/accounts(acc-1)', cra0c_inzalodivision: 484340004, purchaseprocess: 484340001,
      estimatedvalue: 500, estimatedclosedate: '2027-02-28', cra0c_proposalsubmissiondeadline: '2027-01-15T12:00:00+02:00', opportunityratingcode: 1,
      description: null, statuscode: 2,
    });
  });
});

describe('appointment times', () => {
  it('shows Dataverse UTC times in South African time, keeping the right day', async () => {
    const { toSast, mapAppointment } = await import('../../src/data/dataverse/mapping');
    expect(toSast('2026-12-08T07:00:00Z')).toBe('2026-12-08T09:00:00+02:00');
    expect(toSast('2026-12-31T22:30:00Z')).toBe('2027-01-01T00:30:00+02:00');
    expect(toSast(null)).toBeNull();
    expect(mapAppointment({ activityid: 'a', scheduledstart: '2026-12-08T12:00:00Z', statecode: 0 }).start.slice(11, 16)).toBe('14:00');
  });
});

describe('logging an activity from a phone', () => {
  it('files a visit against the deal, marks it done, and books the follow-up at 09:00', async () => {
    const { logActivityRecords } = await import('../../src/data/dataverse/mapping');
    const recs = logActivityRecords({ kind: 'Visit', accountId: 'acc1', opportunityId: 'opp1', note: 'Met the CFO\nmore', followUp: '2026-12-15' }, 'Great Kei Local Municipality', '2026-12-08T10:00:00Z');
    expect(recs).toHaveLength(2);
    expect(recs[0].entitySet).toBe('appointments');
    expect(recs[0].body).toMatchObject({ subject: 'Visit: Met the CFO', 'regardingobjectid_opportunity_appointment@odata.bind': '/opportunities(opp1)' });
    expect(recs[0].complete).toEqual({ statecode: 1, statuscode: 3 });
    expect(recs[1].body).toMatchObject({ subject: 'Follow up: Great Kei Local Municipality', scheduledstart: '2026-12-15T09:00:00+02:00' });
    expect(recs[1].complete).toBeNull();
  });

  it('logs a call as a completed phone call against the account', async () => {
    const { logActivityRecords } = await import('../../src/data/dataverse/mapping');
    const [r] = logActivityRecords({ kind: 'Call', accountId: 'acc1', opportunityId: null, note: 'No answer', followUp: null }, 'X', '2026-12-08T10:00:00Z');
    expect(r.entitySet).toBe('phonecalls');
    expect(r.body).toMatchObject({ 'regardingobjectid_account_phonecall@odata.bind': '/accounts(acc1)', directioncode: true });
    expect(r.complete).toEqual({ statecode: 1, statuscode: 2 });
  });
});

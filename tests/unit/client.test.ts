import { describe, expect, it, vi } from 'vitest';
import page1 from '../fixtures/opportunities-page1.json';
import page2 from '../fixtures/opportunities-page2.json';
import { DataverseClient, DataverseError } from '../../src/data/dataverse/client';
import { DataverseDataSource } from '../../src/data/dataverse/DataverseDataSource';

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

function client(responses: Response[]) {
  const fetchImpl = vi.fn(async (..._args: Parameters<typeof fetch>) => responses.shift() ?? json({}, 500));
  const c = new DataverseClient({ baseUrl: 'https://example.crm4.dynamics.com/', getToken: async () => 'token-1', fetchImpl: fetchImpl as unknown as typeof fetch, sleep: async () => {} });
  return { c, fetchImpl };
}

describe('DataverseClient', () => {
  it('follows @odata.nextLink until every page is read', async () => {
    const { c, fetchImpl } = client([json(page1), json(page2)]);
    const rows = await c.getAll('opportunities?$select=name');
    expect(rows).toHaveLength(3);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(String(fetchImpl.mock.calls[0][0])).toBe('https://example.crm4.dynamics.com/api/data/v9.2/opportunities?$select=name');
    expect(String(fetchImpl.mock.calls[1][0])).toContain('$skiptoken=page2');
  });

  it('sends the token, OData headers and asks for formatted values', async () => {
    const { c, fetchImpl } = client([json({ value: [] })]);
    await c.getAll('accounts');
    const headers = fetchImpl.mock.calls[0][1]!.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer token-1');
    expect(headers['OData-Version']).toBe('4.0');
    expect(headers.Prefer).toContain('OData.Community.Display.V1.FormattedValue');
  });

  it('waits and retries when the service protection limit answers 429', async () => {
    const { c, fetchImpl } = client([json({}, 429, { 'Retry-After': '1' }), json({ value: [{ a: 1 }] })]);
    expect(await c.getAll('accounts')).toEqual([{ a: 1 }]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('turns a Dataverse error into a DataverseError with its code and message', async () => {
    const { c } = client([json({ error: { code: '0x80040220', message: 'Principal user is missing prvReadOpportunity privilege' } }, 403)]);
    const err = await c.getAll('opportunities').catch((e) => e);
    expect(err).toBeInstanceOf(DataverseError);
    expect(err).toMatchObject({ status: 403, code: '0x80040220' });
    expect(err.message).toContain('prvReadOpportunity');
  });

  it('gives up after the retry limit', async () => {
    const { c } = client([json({}, 503), json({}, 503), json({}, 503), json({}, 503)]);
    await expect(c.getAll('accounts')).rejects.toMatchObject({ status: 503 });
  });
});

describe('DataverseDataSource', () => {
  it('maps every page of opportunities', async () => {
    const { c } = client([json(page1), json(page2)]);
    const list = await new DataverseDataSource(c).listOpportunities();
    expect(list.map((o) => o.name)).toEqual(['Billing system upgrade', 'Support SLA renewal', 'Unknown codes']);
  });

  it('closes a won deal through WinOpportunity', async () => {
    const { c, fetchImpl } = client([json(null, 204)]);
    await new DataverseDataSource(c).closeOpportunity('id-1', { outcome: 'Won', finalPrice: 100, closeDate: '2026-12-08' });
    expect(String(fetchImpl.mock.calls[0][0])).toMatch(/WinOpportunity$/);
    expect(JSON.parse(String(fetchImpl.mock.calls[0][1]!.body))).toMatchObject({ Status: 3, OpportunityClose: { '@odata.type': 'Microsoft.Dynamics.CRM.opportunityclose', 'opportunityid@odata.bind': '/opportunities(id-1)', actualrevenue: 100, actualend: '2026-12-08T12:00:00+02:00' } });
  });

  it('closes an Out-Sold deal through LoseOpportunity with status 5', async () => {
    const { c, fetchImpl } = client([json(null, 204)]);
    await new DataverseDataSource(c).closeOpportunity('id-1', { outcome: 'Out-Sold', finalPrice: 90, closeDate: '2026-12-08', winner: 'Competitor A' });
    expect(String(fetchImpl.mock.calls[0][0])).toMatch(/LoseOpportunity$/);
    expect(JSON.parse(String(fetchImpl.mock.calls[0][1]!.body))).toMatchObject({ Status: 5 });
  });

  it('keeps the deadline time when editing a deal whose deadline day is unchanged', async () => {
    const { c, fetchImpl } = client([json({ cra0c_proposalsubmissiondeadline: '2027-01-15T09:00:00Z' }), json({ opportunityid: 'id-1' })]);
    const { emptyDraft } = await import('../../src/domain/validation');
    await new DataverseDataSource(c).updateOpportunity('id-1', { ...emptyDraft(), name: 'Deal', proposalDeadline: '2027-01-15' });
    expect(JSON.parse(String(fetchImpl.mock.calls[1][1]!.body))).not.toHaveProperty('cra0c_proposalsubmissiondeadline');
  });

  it('saves a changed deadline at midday SA time', async () => {
    const { c, fetchImpl } = client([json({ cra0c_proposalsubmissiondeadline: '2027-01-15T09:00:00Z' }), json({ opportunityid: 'id-1' })]);
    const { emptyDraft } = await import('../../src/domain/validation');
    await new DataverseDataSource(c).updateOpportunity('id-1', { ...emptyDraft(), name: 'Deal', proposalDeadline: '2027-01-20' });
    expect(JSON.parse(String(fetchImpl.mock.calls[1][1]!.body))).toMatchObject({ cra0c_proposalsubmissiondeadline: '2027-01-20T12:00:00+02:00' });
  });

  it('finds each person\'s last activity across activities of every kind and their deal edits', async () => {
    const { c, fetchImpl } = client([
      json({ value: [{ _ownerid_value: 'u1', last: '2026-12-01T08:00:00Z' }, { _ownerid_value: 'u2', last: '2026-10-01T08:00:00Z' }] }),
      json({ value: [{ _ownerid_value: 'u2', last: '2026-11-20T08:00:00Z' }] }),
      json({ value: [{ _modifiedby_value: 'u1', last: '2026-12-07T22:30:00Z' }, { _modifiedby_value: 'u3', last: '2026-12-05T09:00:00Z' }] }),
    ]);
    const last = await new DataverseDataSource(c).lastActivity('2025-12-08', '2026-12-08');
    expect(last).toEqual({ u1: '2026-12-08', u2: '2026-11-20', u3: '2026-12-05' });
    const urls = fetchImpl.mock.calls.map((x) => decodeURIComponent(String(x[0])));
    expect(urls[0]).toMatch(/activitypointers\?\$apply=filter\(statecode eq 1/);
    expect(urls[2]).toMatch(/opportunities\?\$apply=.*_modifiedby_value/);
  });
});

import { describe, expect, it } from 'vitest';
import { DataverseDataSource } from '../../src/data/dataverse/DataverseDataSource';
import { OPPORTUNITY_COLUMNS, mapOpportunity } from '../../src/data/dataverse/mapping';
import { client, enabled } from './connection';

const run = enabled ? describe : describe.skip;

run('reading live data (read-only)', () => {
  it('signs in as a real user', async () => {
    const me = await new DataverseDataSource(client).currentUser();
    expect(me.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('reads opportunities and maps every company and sales type code it finds', async () => {
    const rows = await client.get<{ value: Record<string, unknown>[] }>(`opportunities?$select=${OPPORTUNITY_COLUMNS.join(',')}&$top=200`);
    expect(rows.value.length).toBeGreaterThan(0);
    const unknown: string[] = [];
    for (const r of rows.value) {
      const o = mapOpportunity(r);
      if (r.cra0c_inzalodivision != null && o.company === null) unknown.push(`company ${r.cra0c_inzalodivision}`);
      if (r.purchaseprocess != null && o.salesType === null) unknown.push(`sales type ${r.purchaseprocess}`);
    }
    expect([...new Set(unknown)], 'codes the platform does not know').toEqual([]);
  });

  it('can page through all open opportunities', async () => {
    const open = await client.getAll(`opportunities?$select=opportunityid&$filter=statecode eq 0`);
    expect(Array.isArray(open)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { SampleDataSource, buildSampleData } from '../../src/data/sample/SampleDataSource';
import { emptyDraft } from '../../src/domain/validation';

describe('sample data', () => {
  it('is the same on every load', () => {
    expect(buildSampleData('2026-12-08')).toEqual(buildSampleData('2026-12-08'));
  });
  it('has open, won, Out-Sold and Canceled deals', () => {
    const s = new Set(buildSampleData('2026-12-08').opportunities.map((o) => o.status));
    for (const k of ['In Progress', 'Won', 'Out-Sold', 'Canceled']) expect(s.has(k as never)).toBe(true);
  });
  it('never closes a deal in the future', () => {
    for (const o of buildSampleData('2026-12-08').opportunities) if (o.actualCloseDate) expect(o.actualCloseDate <= '2026-12-08').toBe(true);
  });
  it('creates and closes a deal in memory', async () => {
    const ds = new SampleDataSource('2026-12-08');
    const o = await ds.createOpportunity({ ...emptyDraft(), name: 'New', clientId: 'a1', company: 'BI', salesType: 'SLA', forecast: 10, expectedCloseDate: '2027-01-31' });
    expect(o.ownerName).toBe('Thandi Naidoo');
    await ds.closeOpportunity(o.id, { outcome: 'Won', finalPrice: 12, closeDate: '2026-12-08' });
    const after = (await ds.listOpportunities()).find((x) => x.id === o.id)!;
    expect(after).toMatchObject({ state: 'Won', actual: 12 });
  });
});

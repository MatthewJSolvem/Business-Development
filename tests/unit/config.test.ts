import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config';

const reply = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('config.json', () => {
  it('falls back to sample data when there is no config file', async () => {
    expect((await loadConfig(reply({}, 404))).dataSource).toBe('sample');
  });
  it('stays on sample data unless dataSource is "dataverse"', async () => {
    expect((await loadConfig(reply({ dataSource: 'sample', tenantId: 't' }))).dataSource).toBe('sample');
  });
  it('reads a complete live configuration', async () => {
    expect(await loadConfig(reply({ dataSource: 'dataverse', tenantId: 't', clientId: 'c', dataverseUrl: 'https://x.crm4.dynamics.com/' })))
      .toEqual({ dataSource: 'dataverse', tenantId: 't', clientId: 'c', dataverseUrl: 'https://x.crm4.dynamics.com', adminRoles: [] });
    expect((await loadConfig(reply({ dataSource: 'dataverse', tenantId: 't', clientId: 'c', dataverseUrl: 'https://x/', adminRoles: 'CRM Admin, System Administrator' }))).adminRoles)
      .toEqual(['CRM Admin', 'System Administrator']);
  });
  it('refuses a live configuration with missing settings', async () => {
    await expect(loadConfig(reply({ dataSource: 'dataverse', tenantId: 't' }))).rejects.toThrow(/missing/);
  });
});

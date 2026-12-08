import { describe, expect, it } from 'vitest';
import { canConnect, loadConfig } from '../../src/config';

const reply = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const LIVE = { tenantId: 't', clientId: 'c', dataverseUrl: 'https://x.crm4.dynamics.com/' };

describe('config.json', () => {
  it('falls back to sample data when there is no config file', async () => {
    expect((await loadConfig(reply({}, 404))).dataSource).toBe('sample');
  });
  it('stays on sample data unless dataSource says otherwise, but keeps the connection settings for the check', async () => {
    const c = await loadConfig(reply({ dataSource: '', ...LIVE }));
    expect(c.dataSource).toBe('sample');
    expect(canConnect(c)).toBe(true);
    expect(canConnect(await loadConfig(reply({ dataSource: '' })))).toBe(false);
  });
  it('reads a complete live configuration', async () => {
    expect(await loadConfig(reply({ dataSource: 'dataverse', ...LIVE })))
      .toEqual({ dataSource: 'dataverse', tenantId: 't', clientId: 'c', dataverseUrl: 'https://x.crm4.dynamics.com', adminRoles: [] });
    expect((await loadConfig(reply({ dataSource: 'dataverse', ...LIVE, adminRoles: 'CRM Admin, System Administrator' }))).adminRoles)
      .toEqual(['CRM Admin', 'System Administrator']);
  });
  it('accepts read-only live mode', async () => {
    expect((await loadConfig(reply({ dataSource: 'readonly', ...LIVE }))).dataSource).toBe('readonly');
  });
  it('refuses a live configuration with missing settings', async () => {
    await expect(loadConfig(reply({ dataSource: 'dataverse', tenantId: 't' }))).rejects.toThrow(/missing/);
    await expect(loadConfig(reply({ dataSource: 'readonly', tenantId: 't' }))).rejects.toThrow(/missing/);
  });
});

export interface AppConfig {
  /**
   * "sample" until the Dataverse connection is tested. "readonly" reads live data but refuses every save.
   * "dataverse" reads and writes live data.
   */
  dataSource: 'sample' | 'readonly' | 'dataverse';
  tenantId: string;
  clientId: string;
  /** Environment URL, for example https://org.crm4.dynamics.com */
  dataverseUrl: string;
  /** Dataverse security roles whose holders are CRM admins. */
  adminRoles: string[];
}

const SAMPLE: AppConfig = { dataSource: 'sample', tenantId: '', clientId: '', dataverseUrl: '', adminRoles: [] };

/** True when the app registration settings are present, so the Connection check can sign in even on sample data. */
export const canConnect = (c: AppConfig) => !!(c.tenantId && c.clientId && c.dataverseUrl);

/**
 * Settings are read at run time from config.json beside index.html, so the public repository
 * never holds tenant details. The deploy workflow writes that file from repository variables.
 */
export async function loadConfig(fetchImpl: typeof fetch = fetch): Promise<AppConfig> {
  let c: Partial<Omit<AppConfig, 'adminRoles'>> & { adminRoles?: unknown };
  try {
    const res = await fetchImpl(`${import.meta.env.BASE_URL}config.json`, { cache: 'no-store' });
    if (!res.ok) return SAMPLE;
    c = await res.json();
  } catch {
    return SAMPLE;
  }
  const out: AppConfig = {
    dataSource: c.dataSource === 'dataverse' || c.dataSource === 'readonly' ? c.dataSource : 'sample',
    tenantId: c.tenantId ?? '', clientId: c.clientId ?? '', dataverseUrl: (c.dataverseUrl ?? '').replace(/\/+$/, ''),
    adminRoles: (Array.isArray(c.adminRoles) ? c.adminRoles.map(String) : String(c.adminRoles ?? '').split(',')).map((r) => r.trim()).filter(Boolean),
  };
  if (out.dataSource !== 'sample' && !canConnect(out)) throw new Error('config.json is missing tenantId, clientId or dataverseUrl');
  return out;
}

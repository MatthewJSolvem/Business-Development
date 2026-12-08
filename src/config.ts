export interface AppConfig {
  /** "sample" until the app registration and Dataverse connection are set up. */
  dataSource: 'sample' | 'dataverse';
  tenantId: string;
  clientId: string;
  /** Environment URL, for example https://org.crm4.dynamics.com */
  dataverseUrl: string;
}

const SAMPLE: AppConfig = { dataSource: 'sample', tenantId: '', clientId: '', dataverseUrl: '' };

/**
 * Settings are read at run time from config.json beside index.html, so the public repository
 * never holds tenant details. The deploy workflow writes that file from repository variables.
 */
export async function loadConfig(fetchImpl: typeof fetch = fetch): Promise<AppConfig> {
  try {
    const res = await fetchImpl(`${import.meta.env.BASE_URL}config.json`, { cache: 'no-store' });
    if (!res.ok) return SAMPLE;
    const c = (await res.json()) as Partial<AppConfig>;
    if (c.dataSource !== 'dataverse') return SAMPLE;
    if (!c.tenantId || !c.clientId || !c.dataverseUrl) throw new Error('config.json is missing tenantId, clientId or dataverseUrl');
    return { dataSource: 'dataverse', tenantId: c.tenantId, clientId: c.clientId, dataverseUrl: c.dataverseUrl.replace(/\/+$/, '') };
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('config.json')) throw e;
    return SAMPLE;
  }
}

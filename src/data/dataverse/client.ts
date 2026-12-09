export class DataverseError extends Error {
  constructor(public readonly status: number, public readonly code: string | null, message: string) {
    super(message);
    this.name = 'DataverseError';
  }
}

export type TokenProvider = () => Promise<string>;

interface ClientOptions {
  /** Environment URL, for example https://org.crm4.dynamics.com */
  baseUrl: string;
  getToken: TokenProvider;
  fetchImpl?: typeof fetch;
  /** Retries after a 429 or 503 from the service protection limits. */
  maxRetries?: number;
  sleep?: (ms: number) => Promise<void>;
}

const FORMATTED = 'OData.Community.Display.V1.FormattedValue';

/** A small Dataverse Web API client: OData paging, formatted values, typed errors and polite retries. */
export class DataverseClient {
  private readonly api: string;
  private readonly fetchImpl: typeof fetch;
  private readonly maxRetries: number;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly opts: ClientOptions) {
    this.api = `${opts.baseUrl.replace(/\/+$/, '')}/api/data/v9.2/`;
    this.fetchImpl = opts.fetchImpl ?? ((...a) => fetch(...a));
    this.maxRetries = opts.maxRetries ?? 3;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  /** Reads every page of a collection, following @odata.nextLink. */
  async getAll<T = Record<string, unknown>>(path: string): Promise<T[]> {
    const rows: T[] = [];
    let url: string | null = this.api + path;
    while (url) {
      const page: { value: T[]; '@odata.nextLink'?: string } = await this.send('GET', url);
      rows.push(...page.value);
      url = page['@odata.nextLink'] ?? null;
    }
    return rows;
  }

  async get<T = Record<string, unknown>>(path: string): Promise<T> {
    return this.send('GET', this.api + path);
  }

  /** Creates a record and returns it, with the columns in `select`. */
  async create<T = Record<string, unknown>>(entitySet: string, body: object, select: string): Promise<T> {
    return this.send('POST', `${this.api}${entitySet}?$select=${select}`, body, { Prefer: 'return=representation' });
  }

  async update<T = Record<string, unknown>>(entitySet: string, id: string, body: object, select: string): Promise<T> {
    return this.send('PATCH', `${this.api}${entitySet}(${id})?$select=${select}`, body, { Prefer: 'return=representation', 'If-Match': '*' });
  }

  async remove(entitySet: string, id: string): Promise<void> {
    await this.send('DELETE', `${this.api}${entitySet}(${id})`);
  }

  /** Calls an unbound action such as WinOpportunity or LoseOpportunity. */
  async action(name: string, body: object): Promise<void> {
    await this.send('POST', this.api + name, body);
  }

  private async send<T>(method: string, url: string, body?: object, extra: Record<string, string> = {}): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const token = await this.opts.getToken();
      const res = await this.fetchImpl(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'OData-MaxVersion': '4.0',
          'OData-Version': '4.0',
          Prefer: [`odata.include-annotations="${FORMATTED}"`, 'odata.maxpagesize=1000', extra.Prefer].filter(Boolean).join(','),
          ...(body ? { 'Content-Type': 'application/json; charset=utf-8' } : {}),
          ...(extra['If-Match'] ? { 'If-Match': extra['If-Match'] } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      if ((res.status === 429 || res.status === 503) && attempt < this.maxRetries) {
        const wait = Number(res.headers.get('Retry-After') ?? '0');
        await this.sleep((Number.isFinite(wait) && wait > 0 ? wait : 2 ** attempt) * 1000);
        continue;
      }
      if (!res.ok) {
        let code: string | null = null;
        let message = `Dataverse answered ${res.status}`;
        try {
          const j = await res.json();
          code = j?.error?.code ?? null;
          message = j?.error?.message ?? message;
        } catch { /* not JSON */ }
        throw new DataverseError(res.status, code, message);
      }
      if (res.status === 204) return undefined as T;
      return (await res.json()) as T;
    }
  }
}

export function formatted(row: Record<string, unknown>, column: string): string | null {
  const v = row[`${column}@${FORMATTED}`];
  return typeof v === 'string' ? v : null;
}

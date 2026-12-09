import { COMPANY_CODES, OPPORTUNITY_STATUS_CODES, RATING_CODES, SALES_TYPE_CODES } from '../../domain/choices';
import { hasAdminRole } from '../../domain/permissions';
import type { DataverseClient } from './client';
import { COLD_CALL } from './coldCalling';
import { ACCOUNT_COLUMNS, APPOINTMENT_COLUMNS, CONTACT_COLUMNS, OPPORTUNITY_COLUMNS, PHONECALL_COLUMNS, mapOpportunity } from './mapping';
import { userRoles } from './roles';

// Read-only checks run from Administration > Connection check. Nothing here creates, changes or deletes data.

export type CheckStatus = 'pass' | 'warn' | 'fail';
export interface CheckResult { name: string; status: CheckStatus; detail: string }

/** Lookups are read as _name_value; their logical name is the part in between. */
export const logicalName = (column: string) => column.replace(/^_(.*)_value$/, '$1');

type Get = DataverseClient['get'];

async function attributeNames(get: Get, table: string): Promise<Set<string>> {
  const res = await get<{ value: { LogicalName: string }[] }>(`EntityDefinitions(LogicalName='${table}')/Attributes?$select=LogicalName`);
  return new Set(res.value.map((a) => a.LogicalName));
}

async function optionLabels(get: Get, column: string, kind: string): Promise<Record<number, string>> {
  const res = await get<{ OptionSet: { Options: { Value: number; Label: { UserLocalizedLabel: { Label: string } | null } }[] } }>(
    `EntityDefinitions(LogicalName='opportunity')/Attributes(LogicalName='${column}')/Microsoft.Dynamics.CRM.${kind}?$select=LogicalName&$expand=OptionSet($select=Options)`,
  );
  return Object.fromEntries(res.OptionSet.Options.map((o) => [o.Value, o.Label.UserLocalizedLabel?.Label ?? '']));
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function runChecks(client: Pick<DataverseClient, 'get' | 'getAll'>, adminRoles: string[]): Promise<CheckResult[]> {
  const get: Get = client.get.bind(client) as Get;
  const out: CheckResult[] = [];
  const check = async (name: string, run: () => Promise<[CheckStatus, string]>) => {
    try { const [status, detail] = await run(); out.push({ name, status, detail }); } catch (e) { out.push({ name, status: 'fail', detail: message(e) }); }
  };
  let userId = '';

  await check('Sign in to Dataverse', async () => {
    const who = await get<{ UserId: string }>('WhoAmI');
    userId = who.UserId;
    const u = await get<{ fullname: string }>(`systemusers(${who.UserId})?$select=fullname`);
    return ['pass', `Signed in as ${u.fullname}.`];
  });
  if (!userId) return out; // nothing else can work without a connection

  await check('Your security roles', async () => {
    const { direct, viaTeams } = await userRoles({ get } as Pick<DataverseClient, 'get'>, userId);
    const roles = [...direct, ...viaTeams];
    const admin = hasAdminRole(roles, adminRoles);
    const list = [direct.length ? direct.join(', ') : 'none given directly', viaTeams.length ? `through a team: ${viaTeams.join(', ')}` : ''].filter(Boolean).join('; ');
    return [admin || !adminRoles.length ? 'pass' : 'warn', `Roles: ${list}. ${admin ? 'You count as a CRM admin.' : adminRoles.length ? `You don't hold ${adminRoles.join(' or ')}, so you won't count as a CRM admin.` : 'ADMIN_ROLES is not set, so nobody counts as a CRM admin.'}`];
  });

  for (const [table, cols] of [['opportunity', OPPORTUNITY_COLUMNS], ['account', ACCOUNT_COLUMNS], ['contact', CONTACT_COLUMNS], ['appointment', APPOINTMENT_COLUMNS], ['phonecall', PHONECALL_COLUMNS]] as const) {
    await check(`Columns on ${table}`, async () => {
      const names = await attributeNames(get, table);
      const missing = cols.map(logicalName).filter((c) => !names.has(c));
      return missing.length ? ['fail', `Missing: ${missing.join(', ')}.`] : ['pass', `All ${cols.length} columns the app reads exist.`];
    });
  }

  for (const [column, expected, kind] of [
    ['purchaseprocess', SALES_TYPE_CODES, 'PicklistAttributeMetadata'], ['cra0c_inzalodivision', COMPANY_CODES, 'PicklistAttributeMetadata'],
    ['opportunityratingcode', RATING_CODES, 'PicklistAttributeMetadata'], ['statuscode', OPPORTUNITY_STATUS_CODES, 'StatusAttributeMetadata'],
  ] as const) {
    await check(`Choice values for ${column}`, async () => {
      const live = await optionLabels(get, column, kind);
      const wrong = Object.entries(expected).filter(([code, label]) => live[Number(code)] !== label).map(([code, label]) => `${code} should be "${label}" but is "${live[Number(code)] ?? 'missing'}"`);
      const extra = Object.keys(live).filter((code) => !(code in expected)).map((code) => `${code} "${live[Number(code)]}"`);
      if (wrong.length) return ['fail', wrong.join('; ')];
      return extra.length ? ['warn', `Matches, but Dataverse also has values the app doesn't know: ${extra.join(', ')}.`] : ['pass', 'Every value matches.'];
    });
  }

  for (const [table, navs] of [
    ['appointment', ['regardingobjectid_account_appointment', 'regardingobjectid_opportunity_appointment']],
    ['phonecall', ['regardingobjectid_account_phonecall', 'regardingobjectid_opportunity_phonecall']],
  ] as const) {
    await check(`Logging a ${table === 'phonecall' ? 'call' : 'visit'} against a deal or account`, async () => {
      const res = await get<{ value: { ReferencingEntityNavigationPropertyName: string }[] }>(`EntityDefinitions(LogicalName='${table}')/ManyToOneRelationships?$select=ReferencingEntityNavigationPropertyName`);
      const names = new Set(res.value.map((r) => r.ReferencingEntityNavigationPropertyName));
      const missing = navs.filter((n) => !names.has(n));
      return missing.length ? ['fail', `Missing links: ${missing.join(', ')}.`] : ['pass', 'Both links exist.'];
    });
  }

  await check('Read opportunities', async () => {
    const open = await client.getAll(`opportunities?$select=opportunityid&$filter=statecode eq 0`);
    const rows = (await get<{ value: Record<string, unknown>[] }>(`opportunities?$select=${OPPORTUNITY_COLUMNS.join(',')}&$top=500&$orderby=modifiedon desc`)).value;
    const unknown = new Set<string>();
    for (const r of rows) {
      const o = mapOpportunity(r);
      if (r.cra0c_inzalodivision != null && o.company === null) unknown.add(`company code ${r.cra0c_inzalodivision}`);
      if (r.purchaseprocess != null && o.salesType === null) unknown.add(`sales type code ${r.purchaseprocess}`);
    }
    if (unknown.size) return ['fail', `Read ${rows.length} recent deals, but found codes the app doesn't know: ${[...unknown].join(', ')}.`];
    return [rows.length ? 'pass' : 'warn', `${open.length} open deals. Read the ${rows.length} most recently changed deals without problems.`];
  });

  await check('Read accounts, contacts and appointments', async () => {
    const [a, c, ap] = await Promise.all([
      client.getAll('accounts?$select=accountid&$filter=statecode eq 0'), client.getAll('contacts?$select=contactid&$filter=statecode eq 0'),
      get<{ value: unknown[] }>('appointments?$select=activityid&$top=50'),
    ]);
    return [a.length ? 'pass' : 'warn', `${a.length} active accounts, ${c.length} active contacts; appointments readable (${ap.value.length} sampled).`];
  });

  await check('Date fields the app saves', async () => {
    // The app sends the expected close date as a plain date and the proposal deadline as a date and time.
    const odd: string[] = [];
    for (const [col, want] of [['estimatedclosedate', 'DateOnly'], ['cra0c_proposalsubmissiondeadline', 'DateAndTime']] as const) {
      const m = await get<{ Format: string | null; DateTimeBehavior: { Value: string } | null }>(
        `EntityDefinitions(LogicalName='opportunity')/Attributes(LogicalName='${col}')/Microsoft.Dynamics.CRM.DateTimeAttributeMetadata?$select=Format,DateTimeBehavior`,
      );
      if (m.Format !== want) odd.push(`${col} is ${m.Format ?? '?'} (${m.DateTimeBehavior?.Value ?? '?'}), expected ${want}`);
    }
    return odd.length ? ['fail', `${odd.join('; ')}.`] : ['pass', 'Expected close date is date-only and the proposal deadline is a date and time, as the app expects.'];
  });

  await check('Your permission to save', async () => {
    const res = await get<{ RolePrivileges: { PrivilegeName: string; Depth: string }[] }>(`systemusers(${userId})/Microsoft.Dynamics.CRM.RetrieveUserPrivileges()`);
    const have = new Map(res.RolePrivileges.map((p) => [p.PrivilegeName, p.Depth]));
    const need: [string, string][] = [['prvCreateOpportunity', 'create deals'], ['prvWriteOpportunity', 'edit and close deals'], ['prvCreateActivity', 'log and book activities'], ['prvAppendToOpportunity', 'file activities against deals'], ['prvAppendToAccount', 'link deals and activities to accounts']];
    const missing = need.filter(([p]) => !have.has(p)).map(([, what]) => what);
    const write = have.get('prvWriteOpportunity');
    return missing.length ? ['fail', `Your roles don't let you ${missing.join(', ')}.`]
      : ['pass', `You can create deals and log activities. You can edit ${write === 'Global' ? 'any deal' : write === 'Basic' ? 'only your own deals' : `deals at "${write}" level`}.`];
  });

  await check('Contacts and activity changes', async () => {
    const res = await get<{ RolePrivileges: { PrivilegeName: string }[] }>(`systemusers(${userId})/Microsoft.Dynamics.CRM.RetrieveUserPrivileges()`);
    const have = new Set(res.RolePrivileges.map((p) => p.PrivilegeName));
    const need: [string, string][] = [['prvCreateContact', 'add contacts'], ['prvWriteContact', 'edit contacts'], ['prvWriteActivity', 'edit activities'], ['prvDeleteActivity', 'delete activities']];
    const missing = need.filter(([p]) => !have.has(p)).map(([, what]) => what);
    return missing.length ? ['warn', `Your roles don't let you ${missing.join(', ')}. The rest of the app still works.`] : ['pass', 'You can add and edit contacts, and edit and delete activities.'];
  });

  await check('Cold-calling table', async () => {
    let names: Set<string>;
    try { names = await attributeNames(get, COLD_CALL.table); } catch { return ['warn', `The table ${COLD_CALL.table} doesn't exist yet, so Leads and cold calling stays empty.`]; }
    const missing = Object.values(COLD_CALL.columns).filter((c) => !names.has(c));
    if (missing.length) return ['fail', `The table exists but these columns are missing or named differently: ${missing.join(', ')}.`];
    const rows = await client.getAll(`${COLD_CALL.entitySet}?$select=${COLD_CALL.columns.id}`);
    return ['pass', `${rows.length} municipalities in the campaign.`];
  });

  await check('Auditing (for the change log)', async () => {
    const org = (await get<{ value: { isauditenabled: boolean }[] }>('organizations?$select=isauditenabled')).value[0];
    return org?.isauditenabled ? ['pass', 'Auditing is on for the environment.'] : ['warn', 'Auditing is off, so the change log will stay empty until it is switched on.'];
  });

  return out;
}

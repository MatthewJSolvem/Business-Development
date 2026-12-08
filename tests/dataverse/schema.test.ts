import { describe, expect, it } from 'vitest';
import { ACCOUNT_COLUMNS, APPOINTMENT_COLUMNS, CONTACT_COLUMNS, OPPORTUNITY_COLUMNS } from '../../src/data/dataverse/mapping';
import { COMPANY_CODES, OPPORTUNITY_STATUS_CODES, RATING_CODES, SALES_TYPE_CODES } from '../../src/domain/choices';
import { client, enabled, logicalName } from './connection';

const run = enabled ? describe : describe.skip;

async function attributeNames(table: string): Promise<Set<string>> {
  const res = await client.get<{ value: { LogicalName: string }[] }>(`EntityDefinitions(LogicalName='${table}')/Attributes?$select=LogicalName`);
  return new Set(res.value.map((a) => a.LogicalName));
}

async function optionLabels(table: string, column: string, kind = 'PicklistAttributeMetadata'): Promise<Record<number, string>> {
  const res = await client.get<{ OptionSet: { Options: { Value: number; Label: { UserLocalizedLabel: { Label: string } | null } }[] } }>(
    `EntityDefinitions(LogicalName='${table}')/Attributes(LogicalName='${column}')/Microsoft.Dynamics.CRM.${kind}?$select=LogicalName&$expand=OptionSet($select=Options)`,
  );
  return Object.fromEntries(res.OptionSet.Options.map((o) => [o.Value, o.Label.UserLocalizedLabel?.Label ?? '']));
}

run('Dataverse schema matches what the platform expects', () => {
  it.each([
    ['opportunity', OPPORTUNITY_COLUMNS],
    ['account', ACCOUNT_COLUMNS],
    ['contact', CONTACT_COLUMNS],
    ['appointment', APPOINTMENT_COLUMNS],
  ] as const)('every column the platform reads exists on %s', async (table, cols) => {
    const names = await attributeNames(table);
    const missing = cols.map(logicalName).filter((c) => !names.has(c));
    expect(missing, `missing on ${table}`).toEqual([]);
  });

  it.each([
    ['appointment', ['regardingobjectid_account_appointment', 'regardingobjectid_opportunity_appointment']],
    ['phonecall', ['regardingobjectid_account_phonecall', 'regardingobjectid_opportunity_phonecall']],
  ] as const)('logging from a phone can file a %s against an account or a deal', async (table, navs) => {
    const res = await client.get<{ value: { ReferencingEntityNavigationPropertyName: string }[] }>(
      `EntityDefinitions(LogicalName='${table}')/ManyToOneRelationships?$select=ReferencingEntityNavigationPropertyName`,
    );
    const names = new Set(res.value.map((r) => r.ReferencingEntityNavigationPropertyName));
    expect(navs.filter((n) => !names.has(n))).toEqual([]);
  });

  it.each([
    ['purchaseprocess', SALES_TYPE_CODES, 'PicklistAttributeMetadata'],
    ['cra0c_inzalodivision', COMPANY_CODES, 'PicklistAttributeMetadata'],
    ['opportunityratingcode', RATING_CODES, 'PicklistAttributeMetadata'],
    ['statuscode', OPPORTUNITY_STATUS_CODES, 'StatusAttributeMetadata'],
  ] as const)('choice values for %s match', async (column, expected, kind) => {
    const live = await optionLabels('opportunity', column, kind);
    for (const [code, label] of Object.entries(expected)) {
      expect(live[Number(code)], `${column} code ${code}`).toBe(label);
    }
  });
});

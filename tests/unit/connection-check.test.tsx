import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { setConnector } from '../../src/app/connection';
import { runChecks } from '../../src/data/dataverse/checks';
import { ACCOUNT_COLUMNS, APPOINTMENT_COLUMNS, CONTACT_COLUMNS, OPPORTUNITY_COLUMNS, PHONECALL_COLUMNS } from '../../src/data/dataverse/mapping';
import { READ_ONLY_MESSAGE, ReadOnlyDataSource } from '../../src/data/ReadOnlyDataSource';
import { SampleDataSource } from '../../src/data/sample/SampleDataSource';
import { COMPANY_CODES, OPPORTUNITY_STATUS_CODES, RATING_CODES, SALES_TYPE_CODES } from '../../src/domain/choices';

const TODAY = '2026-12-08';
const names = (cols: readonly string[]) => ({ value: cols.map((c) => ({ LogicalName: c.replace(/^_(.*)_value$/, '$1') })) });
const options = (codes: Record<number, string>) => ({ OptionSet: { Options: Object.entries(codes).map(([v, l]) => ({ Value: Number(v), Label: { UserLocalizedLabel: { Label: l } } })) } });

/** A fake Dataverse that answers the check's read requests like a healthy environment. */
function fakeClient(overrides: Record<string, unknown> = {}) {
  const answers: [RegExp, unknown][] = [
    ...Object.entries(overrides).map(([k, v]) => [new RegExp(k), v] as [RegExp, unknown]),
    [/RetrieveUserPrivileges/, { RolePrivileges: ['prvCreateOpportunity', 'prvWriteOpportunity', 'prvCreateActivity', 'prvAppendToOpportunity', 'prvAppendToAccount'].map((n) => ({ PrivilegeName: n, Depth: 'Basic' })) }],
    [/^WhoAmI$/, { UserId: '00000000-0000-0000-0000-000000000001' }],
    [/systemuserroles_association/, { value: [{ name: 'Salesperson' }] }],
    [/^systemusers\(/, { fullname: 'Test User' }],
    [/LogicalName='opportunity'\)\/Attributes\?/, names(OPPORTUNITY_COLUMNS)],
    [/LogicalName='account'\)\/Attributes\?/, names(ACCOUNT_COLUMNS)],
    [/LogicalName='contact'\)\/Attributes\?/, names(CONTACT_COLUMNS)],
    [/LogicalName='appointment'\)\/Attributes\?/, names(APPOINTMENT_COLUMNS)],
    [/LogicalName='phonecall'\)\/Attributes\?/, names(PHONECALL_COLUMNS)],
    [/^teams\?/, { value: [] }],
    [/purchaseprocess'/, options(SALES_TYPE_CODES)], [/cra0c_inzalodivision'/, options(COMPANY_CODES)],
    [/opportunityratingcode'/, options(RATING_CODES)], [/'statuscode'/, options(OPPORTUNITY_STATUS_CODES)],
    [/appointment'\)\/ManyToOne/, { value: [{ ReferencingEntityNavigationPropertyName: 'regardingobjectid_account_appointment' }, { ReferencingEntityNavigationPropertyName: 'regardingobjectid_opportunity_appointment' }] }],
    [/phonecall'\)\/ManyToOne/, { value: [{ ReferencingEntityNavigationPropertyName: 'regardingobjectid_account_phonecall' }, { ReferencingEntityNavigationPropertyName: 'regardingobjectid_opportunity_phonecall' }] }],
    [/^opportunities\?/, { value: [{ opportunityid: 'o1', name: 'Deal', statecode: 0, statuscode: 1, cra0c_inzalodivision: Number(Object.keys(COMPANY_CODES)[0]) }] }],
    [/^appointments\?/, { value: [{}] }],
    [/^organizations\?/, { value: [{ isauditenabled: false }] }],
    [/proposalsubmissiondeadline'\)\/Microsoft\.Dynamics\.CRM\.DateTime/, { Format: 'DateAndTime', DateTimeBehavior: { Value: 'UserLocal' } }],
    [/DateTimeAttributeMetadata/, { Format: 'DateOnly', DateTimeBehavior: { Value: 'DateOnly' } }],
    [/^EntityDefinitions\(LogicalName='cra0c_coldcalltarget'\)/, new Error('404 not found')],
  ];
  const find = (path: string) => { const a = answers.find(([re]) => re.test(path)); if (!a) throw new Error(`unexpected ${path}`); if (a[1] instanceof Error) throw a[1]; return a[1]; };
  return {
    get: async (path: string) => find(path),
    getAll: async (path: string) => (/^opportunities/.test(path) ? [{}, {}] : /^accounts/.test(path) ? [{}, {}, {}] : [{}]),
  } as never;
}

describe('Connection check (read-only)', () => {
  it('passes on a healthy environment and warns about auditing and admin role', async () => {
    const r = await runChecks(fakeClient(), ['System Administrator']);
    expect(r.filter((x) => x.status === 'fail')).toEqual([]);
    expect(r.find((x) => x.name === 'Cold-calling table')?.status).toBe('warn');
    expect(r.find((x) => x.name === 'Sign in to Dataverse')?.detail).toBe('Signed in as Test User.');
    expect(r.find((x) => x.name === 'Your security roles')?.status).toBe('warn');
    expect(r.find((x) => x.name.startsWith('Auditing'))?.status).toBe('warn');
    expect(r.find((x) => x.name === 'Read opportunities')?.detail).toMatch(/^2 open deals/);
    expect(r.find((x) => x.name === 'Your permission to save')?.detail).toMatch(/only your own deals/);
    expect(r.find((x) => x.name === 'Date fields the app saves')?.status).toBe('pass');
  });

  it('counts an admin role that comes through a team', async () => {
    const r = await runChecks(fakeClient({ '^teams\\?': { value: [{ name: 'Sales', teamroles_association: [{ name: 'System Administrator' }] }] } }), ['System Administrator']);
    const roles = r.find((x) => x.name === 'Your security roles')!;
    expect(roles.status).toBe('pass');
    expect(roles.detail).toMatch(/through a team: System Administrator/);
  });

  it('reports a missing column and a renamed choice value', async () => {
    const r = await runChecks(fakeClient({
      "LogicalName='account'\\)/Attributes\\?": names(ACCOUNT_COLUMNS.slice(1)),
      "purchaseprocess'": options({ ...SALES_TYPE_CODES, [Number(Object.keys(SALES_TYPE_CODES)[0])]: 'Renamed' }),
    }), []);
    expect(r.find((x) => x.name === 'Columns on account')).toMatchObject({ status: 'fail' });
    expect(r.find((x) => x.name === 'Choice values for purchaseprocess')?.detail).toMatch(/is "Renamed"/);
  });

  it('stops after sign-in fails', async () => {
    const r = await runChecks({ get: async () => { throw new Error('401 Unauthorized'); }, getAll: async () => [] } as never, []);
    expect(r).toEqual([{ name: 'Sign in to Dataverse', status: 'fail', detail: '401 Unauthorized' }]);
  });
});

describe('Read-only live mode', () => {
  afterEach(() => setConnector(null));

  it('reads normally but refuses every save', async () => {
    const ro = new ReadOnlyDataSource(new SampleDataSource(TODAY));
    expect((await ro.listOpportunities()).length).toBeGreaterThan(0);
    await expect(ro.logActivity({ kind: 'Call', accountId: 'a1', opportunityId: null, note: 'x', followUp: null })).rejects.toThrow(READ_ONLY_MESSAGE);
    await expect(ro.closeOpportunity('o1', { outcome: 'Won', finalPrice: 1, closeDate: TODAY })).rejects.toThrow(READ_ONLY_MESSAGE);
  });

  it('shows a read-only banner', async () => {
    window.location.hash = '#/';
    render(<App source={new ReadOnlyDataSource(new SampleDataSource(TODAY))} today={TODAY} />);
    await waitFor(() => expect(screen.getByRole('note')).toHaveTextContent('read-only'));
  });

  it('runs the check from Administration after signing in', async () => {
    let signedIn = false;
    setConnector({ get signedIn() { return signedIn; }, signIn: async () => { signedIn = true; }, run: async () => [{ name: 'Sign in to Dataverse', status: 'pass', detail: 'Signed in as Test User.' }] });
    window.location.hash = '#/admin?tab=connection-check';
    render(<App source={new SampleDataSource(TODAY)} today={TODAY} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in and run checks' }));
    const res = await screen.findByRole('region', { name: 'Check results' });
    expect(within(res).getByText('Ready for read-only live data')).toBeInTheDocument();
    expect(signedIn).toBe(true);
  });

  it('explains what is missing when the registration settings are not deployed', async () => {
    window.location.hash = '#/admin?tab=connection-check';
    render(<App source={new SampleDataSource(TODAY)} today={TODAY} />);
    expect(await screen.findByText(/app registration settings/)).toBeInTheDocument();
  });
});

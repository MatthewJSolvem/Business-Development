import { describe, expect, it } from 'vitest';
import { COLD_CALL, mapColdCalling } from '../../src/data/dataverse/coldCalling';
import type { Account } from '../../src/domain/types';

const C = COLD_CALL.columns;
const F = '@OData.Community.Display.V1.FormattedValue';
const row = (o: Record<string, unknown>) => ({ [C.id]: 'r1', [C.inScope]: true, [C.companyPresent]: 'Unassigned', ...o });
const account = (o: Partial<Account>): Account => ({ id: 'a1', name: '', province: null, level: null, demarcationCode: null, latitude: null, longitude: null, ...o });

describe('Cold Call Target rows from Dataverse', () => {
  it('links rows to CRM accounts by demarcation code, or by name when the code is missing', () => {
    const { targets } = mapColdCalling([
      row({ [C.id]: 'r1', [C.municipality]: 'Great Kei LM', [C.demarcationCode]: 'EC123' }),
      row({ [C.id]: 'r2', [C.municipality]: 'KSD LM', [C.province]: 'Eastern Cape' }),
      row({ [C.id]: 'r3', [C.municipality]: 'Unknown Place' }),
    ], [account({ id: 'acc-gk', demarcationCode: 'EC123' }), account({ id: 'acc-ksd', name: 'King Sabata Dalindyebo Local Municipality' })]);
    expect(targets.map((t) => t.accountId)).toEqual(['acc-gk', 'acc-ksd', 'cc:r3']);
  });

  it('turns the latest call into a call, reading choices by their labels', () => {
    const { targets, calls } = mapColdCalling([row({
      [C.municipality]: 'Frances Baard DM', [C.callStatus]: 1, [`${C.callStatus}${F}`]: 'Spoke to decision-maker',
      [C.response]: 5, [`${C.response}${F}`]: 'Already has a supplier / system', [C.lastCallDate]: '2026-10-12', [C.calledBy]: 'A Caller',
      [C.followUp]: '2026-10-20', [C.nextStep]: 'Send brochure', [`${C.level}${F}`]: 'District',
    })], []);
    expect(calls).toEqual([{ id: 'cc:r1', accountId: 'cc:r1', date: '2026-10-12', callerId: 'A Caller', callerName: 'A Caller', reached: 'Decision-maker', response: 'Already has a supplier' }]);
    expect(targets[0]).toMatchObject({ level: 'District', followUp: '2026-10-20', nextStep: 'Send brochure', existingClientGroup: null });
  });

  it('marks existing clients by the company present, and makes no call for them', () => {
    const { targets, calls } = mapColdCalling([row({ [C.municipality]: 'X', [C.inScope]: false, [C.companyPresent]: 'RData', [`${C.callStatus}${F}`]: 'Existing client (not a target)' })], []);
    expect(targets[0].existingClientGroup).toBe('R-Data');
    expect(calls).toEqual([]);
  });
});

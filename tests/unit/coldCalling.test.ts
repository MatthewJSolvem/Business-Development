import { describe, expect, it } from 'vitest';
import { callsByWeek, funnel, weekStart } from '../../src/domain/coldCalling';
import type { CallLog, ColdCallTarget } from '../../src/domain/types';

const t = (id: string, existing: ColdCallTarget['existingClientGroup'] = null): ColdCallTarget => ({ accountId: id, municipality: id, province: null, level: null, incumbent: null, existingClientGroup: existing, nextStep: null, followUp: null, callerName: null });
const c = (accountId: string, date: string, reached: CallLog['reached'], response: CallLog['response'] = null): CallLog => ({ id: `${accountId}${date}`, accountId, date, callerId: 'u', callerName: 'U', reached, response });

describe('cold-calling funnel', () => {
  const targets = [t('a'), t('b'), t('c'), t('d', 'Inzalo')];
  const calls = [c('a', '2026-11-02', 'No answer'), c('a', '2026-11-09', 'Decision-maker', 'Interested - meeting booked'), c('b', '2026-11-03', 'Gatekeeper', 'Call back later'), c('d', '2026-11-03', 'Decision-maker', 'Interested - send information')];
  it('leaves existing clients out of the targets and counts each municipality once', () => {
    expect(funnel(targets, calls)).toEqual({ targets: 3, called: 2, spoke: 2, decisionMaker: 1, positive: 1, meetings: 1 });
  });
  it('groups calls by week starting Monday', () => {
    expect(weekStart('2026-12-06')).toBe('2026-11-30');
    expect(callsByWeek(calls).map((w) => [w.week, w.calls])).toEqual([['2026-11-02', 3], ['2026-11-09', 1]]);
  });
});

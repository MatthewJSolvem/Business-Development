import { describe, expect, it } from 'vitest';
import { summariseAccounts } from '../../src/domain/accounts';
import type { Account, Activity, Contract } from '../../src/domain/types';
import { opp, won } from './factory';

const acc = (id: string): Account => ({ id, name: id, province: null, level: null, demarcationCode: null, latitude: null, longitude: null });
const T = '2026-12-08';
const act = (regardingId: string, day: string): Activity => ({ id: day, kind: 'Appointment', subject: '', location: null, start: `${day}T09:00:00+02:00`, end: null, ownerId: 'u', ownerName: '', regardingId, regardingName: null, state: 'Completed' });
const contract = (clientId: string, company: Contract['company'], status: Contract['status']): Contract => ({ id: 'k', name: '', number: null, clientId, clientName: '', company, ownerId: 'u', ownerName: '', type: null, startDate: null, endDate: null, value: null, status, sourceOpportunityId: null, renewalOpportunityId: null });

describe('account relationships', () => {
  it('a recent win makes a client served by that group', () => {
    const [s] = summariseAccounts([acc('a1')], [won({ clientId: 'a1', company: 'BI', actualCloseDate: '2025-01-01' })], [], [], T);
    expect(s).toMatchObject({ relationship: 'Client', servedBy: ['Inzalo'] });
  });
  it('a live contract also counts, an ended one does not', () => {
    expect(summariseAccounts([acc('a1')], [], [contract('a1', 'Solvem', 'Active')], [], T)[0].servedBy).toEqual(['Solvem']);
    expect(summariseAccounts([acc('a1')], [], [contract('a1', 'Solvem', 'Not renewed')], [], T)[0].relationship).toBe('Not contacted');
  });
  it('an open deal or recent activity makes a prospect', () => {
    expect(summariseAccounts([acc('a1')], [opp({ clientId: 'a1', forecast: 50 })], [], [], T)[0]).toMatchObject({ relationship: 'Prospect', openDeals: 1, openForecast: 50 });
    expect(summariseAccounts([acc('a1')], [], [], [act('a1', '2026-06-01')], T)[0]).toMatchObject({ relationship: 'Prospect', lastContact: '2026-06-01' });
  });
  it('ignores future activities when finding the last contact', () => {
    expect(summariseAccounts([acc('a1')], [], [], [act('a1', '2026-12-20'), act('a1', '2026-11-01')], T)[0].lastContact).toBe('2026-11-01');
  });
});

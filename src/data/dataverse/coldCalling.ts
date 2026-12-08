import type { Account, CallLog, CallReach, CallResponse, ColdCallTarget, CompanyGroup } from '../../domain/types';
import { locate } from '../../domain/locate';
import { formatted } from './client';

/**
 * The Cold Call Target table: one row per municipality, loaded from the cold-calling workbook.
 * These are the expected logical names; confirm them against the names Power Apps reports and change them here only.
 * Choices are read by their labels (formatted values), so their option numbers don't matter.
 */
export const COLD_CALL = {
  entitySet: 'cra0c_coldcalltargets',
  table: 'cra0c_coldcalltarget',
  columns: {
    id: 'cra0c_coldcalltargetid',
    municipality: 'cra0c_municipality',
    demarcationCode: 'cra0c_demarcationcode',
    province: 'cra0c_province',
    level: 'cra0c_level',
    companyPresent: 'cra0c_companypresent',
    inScope: 'cra0c_inscope',
    callStatus: 'cra0c_callstatus',
    response: 'cra0c_response',
    callsMade: 'cra0c_callsmade',
    lastCallDate: 'cra0c_lastcalldate',
    calledBy: 'cra0c_calledby',
    nextStep: 'cra0c_nextstep',
    followUp: 'cra0c_followupdate',
  },
} as const;

const C = COLD_CALL.columns;
export const COLD_CALL_SELECT = Object.values(C).join(',');

const REACH: Record<string, CallReach> = {
  'Spoke to decision-maker': 'Decision-maker', 'Spoke to gatekeeper': 'Gatekeeper', 'No answer / voicemail': 'No answer',
};
const RESPONSES: Record<string, CallResponse> = {
  'Interested - meeting booked': 'Interested - meeting booked', 'Interested - send information': 'Interested - send information',
  'Call back later': 'Call back later', 'Not interested': 'Not interested', 'Already has a supplier / system': 'Already has a supplier',
};
const GROUP_OF_PRESENCE: Record<string, CompanyGroup> = { solvem: 'Solvem', rdata: 'R-Data', 'r-data': 'R-Data', inzalo: 'Inzalo' };

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const date = (v: unknown) => (typeof v === 'string' && v ? v.slice(0, 10) : null);

/**
 * Turns table rows into the campaign the screen shows. Each row is linked to its CRM account by demarcation code or
 * name when it can be; otherwise it keeps its own id. The table holds the latest call per municipality, so each
 * called municipality gives one call, on its last call date.
 */
export function mapColdCalling(rows: Record<string, unknown>[], accounts: Account[]): { targets: ColdCallTarget[]; calls: CallLog[] } {
  const byCode = new Map<string, Account>(), byPlace = new Map<string, Account>();
  for (const a of accounts) {
    if (a.demarcationCode) byCode.set(a.demarcationCode.toUpperCase(), a);
    const p = locate(a);
    if (p?.source === 'municipality') byPlace.set(`${p.lat},${p.lon}`, a);
  }
  const targets: ColdCallTarget[] = [], calls: CallLog[] = [];
  for (const r of rows) {
    const name = str(r[C.municipality]) ?? '(no name)';
    const code = str(r[C.demarcationCode])?.toUpperCase() ?? null;
    const level = formatted(r, C.level) as ColdCallTarget['level'];
    const province = str(r[C.province]);
    const spot = locate({ name, province, level, demarcationCode: code, latitude: null, longitude: null });
    const account = (code && byCode.get(code)) || (spot && byPlace.get(`${spot.lat},${spot.lon}`)) || null;
    const accountId = account?.id ?? `cc:${String(r[C.id])}`;
    const presence = str(r[C.companyPresent]);
    const status = formatted(r, C.callStatus) ?? '';
    const inScope = r[C.inScope] !== false;
    const caller = str(r[C.calledBy]);
    targets.push({
      accountId, municipality: name, province, level, incumbent: presence && presence !== 'Unassigned' ? presence : null,
      existingClientGroup: !inScope || status.startsWith('Existing client') ? (GROUP_OF_PRESENCE[(presence ?? '').toLowerCase()] ?? 'Inzalo') : null,
      nextStep: str(r[C.nextStep]), followUp: date(r[C.followUp]), callerName: caller,
    });
    const when = date(r[C.lastCallDate]);
    const reached = REACH[status];
    if (when && reached) {
      calls.push({ id: `cc:${String(r[C.id])}`, accountId, date: when, callerId: caller ?? '', callerName: caller ?? 'Unknown', reached, response: RESPONSES[formatted(r, C.response) ?? ''] ?? null });
    }
  }
  return { targets, calls };
}

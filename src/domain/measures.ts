import { daysBetween, firstOfMonth, monthKey, type MonthKey } from './dates';
import type { IsoDate, Opportunity, SalesType } from './types';

// These follow the measures in the Power BI sales report (read 2026-12-08).
// Each function names the measure it matches.

const inMonths = (date: IsoDate | null, months: ReadonlySet<MonthKey>) => !!date && months.has(monthKey(date));

/** Total Forecast = SUM(Forecast Amount), counted by expected close month. */
export function totalForecast(opps: Opportunity[], months: ReadonlySet<MonthKey>): number {
  return opps.reduce((t, o) => (inMonths(o.expectedCloseDate, months) ? t + (o.forecast ?? 0) : t), 0);
}

/** Total Actual = SUM(Actual Amount), counted by actual close month. */
export function totalActual(opps: Opportunity[], months: ReadonlySet<MonthKey>): number {
  return opps.reduce((t, o) => (o.state === 'Won' && inMonths(o.actualCloseDate, months) ? t + (o.actual ?? 0) : t), 0);
}

/** Variance = Actual − Forecast. */
export function variance(actual: number, forecast: number): number {
  return actual - forecast;
}

/** Achievement % = DIVIDE(Actual, Forecast): null when there is no forecast. */
export function achievement(actual: number, forecast: number): number | null {
  return forecast === 0 ? null : actual / forecast;
}

export type AchievementStatus = 'On Target' | 'At Risk' | 'Behind' | 'No Data';

/** Achievement Status: 95% and above On Target, 80% and above At Risk, below that Behind. */
export function achievementStatus(ratio: number | null): AchievementStatus {
  if (ratio === null) return 'No Data';
  if (ratio >= 0.95) return 'On Target';
  if (ratio >= 0.8) return 'At Risk';
  return 'Behind';
}

/**
 * Win Rate % = Won ÷ (Won + Lost). Only Out-Sold counts as lost; Canceled deals are left out
 * entirely (agreed 2026-12-08). Null when nothing has closed.
 */
export function winRate(opps: Opportunity[]): number | null {
  let won = 0, lost = 0;
  for (const o of opps) {
    if (o.status === 'Won') won++;
    else if (o.status === 'Out-Sold') lost++;
  }
  return won + lost === 0 ? null : won / (won + lost);
}

const ofType = (t: SalesType) => (o: Opportunity) => o.salesType === t;

/** Tender Conversion Rate: win rate for sales type Tender. */
export const tenderConversion = (opps: Opportunity[]) => winRate(opps.filter(ofType('Tender')));

/** SLA Renewal Success Rate: win rate for sales type SLA. */
export const slaRenewalRate = (opps: Opportunity[]) => winRate(opps.filter(ofType('SLA')));

/** Overdue Revenue: forecast of open deals whose expected close date is before the 1st of this month. */
export function overdueOpportunities(opps: Opportunity[], today: IsoDate): Opportunity[] {
  const cutoff = firstOfMonth(today);
  return opps.filter((o) => o.state === 'Open' && !!o.expectedCloseDate && o.expectedCloseDate < cutoff);
}

export function overdueRevenue(opps: Opportunity[], today: IsoDate): number {
  return overdueOpportunities(opps, today).reduce((t, o) => t + (o.forecast ?? 0), 0);
}

export type CloseTiming = 'Early' | 'On time' | 'Late' | 'Not closed' | 'Open';

/**
 * Close Timing, counted by days (agreed 2026-12-08): Early = closed before the expected close date,
 * On time = closed on it, Late = closed after it, Not closed = still open after it.
 * 'Open' means still open and not yet due.
 */
export function closeTiming(o: Opportunity, today: IsoDate): CloseTiming | null {
  if (!o.expectedCloseDate) return null;
  if (o.state === 'Open') return o.expectedCloseDate < today ? 'Not closed' : 'Open';
  if (!o.actualCloseDate) return null;
  const d = daysBetween(o.expectedCloseDate, o.actualCloseDate);
  return d < 0 ? 'Early' : d === 0 ? 'On time' : 'Late';
}

/** Early Close Impact: actual amount of deals that closed early. */
export function earlyCloseImpact(opps: Opportunity[], months: ReadonlySet<MonthKey>, today: IsoDate): number {
  return opps
    .filter((o) => closeTiming(o, today) === 'Early')
    .reduce((t, o) => (inMonths(o.actualCloseDate, months) ? t + (o.actual ?? 0) : t), 0);
}

export interface Counts { open: number; won: number; lost: number }

/** Open, Won and Lost counts. Lost here means Out-Sold; Canceled is not counted. */
export function counts(opps: Opportunity[]): Counts {
  const c = { open: 0, won: 0, lost: 0 };
  for (const o of opps) {
    if (o.state === 'Open') c.open++;
    else if (o.status === 'Won') c.won++;
    else if (o.status === 'Out-Sold') c.lost++;
  }
  return c;
}

/** Open deals that need data: no forecast, no expected close date, or late and still open (the "Missing Data" page). */
export interface DataIssue { opportunity: Opportunity; issues: ('No forecast' | 'No expected close date' | 'No sales type' | 'Late and not closed')[] }

export function dataIssues(opps: Opportunity[], today: IsoDate): DataIssue[] {
  const out: DataIssue[] = [];
  for (const o of opps) {
    if (o.state !== 'Open') continue;
    const issues: DataIssue['issues'] = [];
    if (!o.forecast) issues.push('No forecast');
    if (!o.expectedCloseDate) issues.push('No expected close date');
    if (!o.salesType) issues.push('No sales type');
    if (o.expectedCloseDate && o.expectedCloseDate < today) issues.push('Late and not closed');
    if (issues.length) out.push({ opportunity: o, issues });
  }
  return out;
}

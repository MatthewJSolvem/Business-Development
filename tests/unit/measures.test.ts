import { describe, expect, it } from 'vitest';
import {
  achievement, achievementStatus, closeTiming, counts, dataIssues, earlyCloseImpact, overdueRevenue,
  slaRenewalRate, tenderConversion, totalActual, totalForecast, variance, winRate,
} from '../../src/domain/measures';
import { canceled, opp, outSold, won } from './factory';

const months = (...k: string[]) => new Set(k);

describe('Total Forecast and Total Actual', () => {
  it('counts forecast by expected close month', () => {
    const list = [opp({ forecast: 100, expectedCloseDate: '2026-11-30' }), opp({ forecast: 50, expectedCloseDate: '2026-10-15' }), opp({ forecast: 7, expectedCloseDate: null })];
    expect(totalForecast(list, months('2026-11'))).toBe(100);
    expect(totalForecast(list, months('2026-10', '2026-11'))).toBe(150);
  });

  it('counts actual by actual close month, not expected month', () => {
    const list = [won({ actual: 90, expectedCloseDate: '2026-11-30', actualCloseDate: '2026-10-20' })];
    expect(totalActual(list, months('2026-11'))).toBe(0);
    expect(totalActual(list, months('2026-10'))).toBe(90);
  });

  it('ignores actual amounts on deals that are not won', () => {
    expect(totalActual([outSold({ actual: 40, actualCloseDate: '2026-11-02' })], months('2026-11'))).toBe(0);
  });

  it('treats a missing forecast as zero', () => {
    expect(totalForecast([opp({ forecast: null })], months('2026-11'))).toBe(0);
  });
});

describe('Variance and Achievement', () => {
  it('variance is actual minus forecast', () => expect(variance(80, 100)).toBe(-20));
  it('achievement divides actual by forecast', () => expect(achievement(80, 100)).toBe(0.8));
  it('achievement is "no data" when forecast is zero, like DIVIDE', () => expect(achievement(50, 0)).toBeNull());
  it.each([
    [0.95, 'On Target'], [1.2, 'On Target'], [0.9499, 'At Risk'], [0.8, 'At Risk'], [0.7999, 'Behind'], [0, 'Behind'], [null, 'No Data'],
  ] as const)('%s is %s', (r, s) => expect(achievementStatus(r)).toBe(s));
});

describe('Win rates', () => {
  it('counts only Out-Sold as lost and leaves Canceled out', () => {
    expect(winRate([won(), won(), outSold(), canceled(), canceled()])).toBeCloseTo(2 / 3);
  });
  it('is null when nothing has closed', () => expect(winRate([opp(), canceled()])).toBeNull());
  it('tender conversion uses only Tender deals', () => {
    expect(tenderConversion([won({ salesType: 'Tender' }), outSold({ salesType: 'Tender' }), won({ salesType: 'SLA' })])).toBe(0.5);
  });
  it('SLA renewal uses only SLA deals', () => {
    expect(slaRenewalRate([won({ salesType: 'SLA' }), outSold({ salesType: 'Tender' })])).toBe(1);
  });
});

describe('Overdue Revenue', () => {
  it('sums open deals due before the 1st of the current month', () => {
    const list = [
      opp({ forecast: 10, expectedCloseDate: '2026-11-30' }),
      opp({ forecast: 20, expectedCloseDate: '2026-12-01' }),
      won({ forecast: 40, expectedCloseDate: '2026-10-01' }),
    ];
    expect(overdueRevenue(list, '2026-12-08')).toBe(10);
  });
});

describe('Close Timing, by days', () => {
  const today = '2026-12-08';
  it('Early, On time and Late compare the close date to the expected date', () => {
    expect(closeTiming(won({ expectedCloseDate: '2026-11-30', actualCloseDate: '2026-11-29' }), today)).toBe('Early');
    expect(closeTiming(won({ expectedCloseDate: '2026-11-30', actualCloseDate: '2026-11-30' }), today)).toBe('On time');
    expect(closeTiming(outSold({ expectedCloseDate: '2026-11-30', actualCloseDate: '2026-12-01' }), today)).toBe('Late');
  });
  it('Not closed means still open after the expected date', () => {
    expect(closeTiming(opp({ expectedCloseDate: '2026-12-07' }), today)).toBe('Not closed');
    expect(closeTiming(opp({ expectedCloseDate: '2026-12-08' }), today)).toBe('Open');
  });
  it('early close impact sums actuals of early deals', () => {
    const list = [won({ actual: 5, expectedCloseDate: '2026-12-31', actualCloseDate: '2026-11-10' }), won({ actual: 9, expectedCloseDate: '2026-11-01', actualCloseDate: '2026-11-10' })];
    expect(earlyCloseImpact(list, new Set(['2026-11']), today)).toBe(5);
  });
});

describe('Counts and data quality', () => {
  it('counts open, won and Out-Sold lost', () => {
    expect(counts([opp(), opp({ status: 'On Hold' }), won(), outSold(), canceled()])).toEqual({ open: 2, won: 1, lost: 1 });
  });
  it('lists open deals with missing data', () => {
    const issues = dataIssues([opp({ forecast: null, salesType: null, expectedCloseDate: '2026-12-01' }), won({ forecast: null })], '2026-12-08');
    expect(issues).toHaveLength(1);
    expect(issues[0].issues).toEqual(['No forecast', 'No sales type', 'Late and not closed']);
  });
});

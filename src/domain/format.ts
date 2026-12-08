/** "R 1,234,567" — every amount in the platform is in rand. */
export function rand(n: number): string {
  const s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${n < 0 ? '−' : ''}R ${s}`;
}

/** "R 1.23M" or "R 450K" for tight spaces such as chart labels. */
export function randShort(n: number): string {
  const a = Math.abs(n), sign = n < 0 ? '−' : '';
  if (a >= 1e6) return `${sign}R ${(a / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `${sign}R ${Math.round(a / 1e3)}K`;
  return `${sign}R ${Math.round(a)}`;
}

export function percent(ratio: number | null): string {
  return ratio === null ? 'No data' : `${Math.round(ratio * 100)}%`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "8 Dec 2026" */
export function shortDate(iso: string | null): string {
  if (!iso) return '–';
  return `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
}

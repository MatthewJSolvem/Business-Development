import { Children, Fragment, cloneElement, isValidElement, useState, type ReactElement, type ReactNode, type TableHTMLAttributes } from 'react';

type Props = TableHTMLAttributes<HTMLTableElement> & { children?: ReactNode };
interface Sort { col: number; dir: 'asc' | 'desc' }
type El = ReactElement<Record<string, unknown> & { children?: ReactNode; className?: string; colSpan?: number }>;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** The text a cell shows, read from its JSX. Small components that show one number (Money, AchievementPill) give that number. */
export function textOf(node: ReactNode): string | number {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return node;
  if (Array.isArray(node)) {
    const parts = node.map(textOf).filter((p) => p !== '');
    return parts.length === 1 ? parts[0] : parts.join('');
  }
  if (isValidElement(node)) {
    const p = (node as El).props;
    if (p['data-sort'] !== undefined) return p['data-sort'] as string | number;
    if (p['aria-hidden']) return '';
    if (p.children === undefined) {
      for (const k of ['value', 'ratio']) if (typeof p[k] === 'number') return p[k] as number;
      return '';
    }
    return textOf(p.children);
  }
  return '';
}

/** Turns cell text into something comparable: a number, a date, plain text, or null when the cell is empty. */
export function sortKey(v: string | number): number | string | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = v.replace(/[▸▾]/g, '').trim();
  if (s === '' || s === '–' || s === '-' || s === 'None' || s === 'Not set') return null;
  const d = s.match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/);
  if (d && MONTHS.includes(d[2].toLowerCase())) return Date.UTC(+d[3], MONTHS.indexOf(d[2].toLowerCase()), +d[1]);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return Date.parse(s.slice(0, 10));
  const n = s.replace(/^\+/, '').replace(/[−–]/g, '-').replace(/R\s?/, '').replace(/,/g, '').replace(/\s/g, '');
  const m = n.match(/^(-?\d+(?:\.\d+)?)(%|[kKM]|d)?$/);
  if (m) return Number(m[1]) * (m[2] === 'M' ? 1e6 : m[2] === 'k' || m[2] === 'K' ? 1e3 : 1);
  return s.toLowerCase();
}

export function compareKeys(a: number | string | null, b: number | string | null): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

const flat = (n: ReactNode): El[] => Children.toArray(n).flatMap((c) =>
  isValidElement(c) && c.type === Fragment ? flat((c as El).props.children) : isValidElement(c) ? [c as El] : []);

/** The cell under column `col`, counting colSpan. */
function cellAt(row: El, col: number): ReactNode {
  let at = 0;
  for (const cell of flat(row.props.children)) {
    const span = Number(cell.props.colSpan ?? 1);
    if (col < at + span) return span === 1 ? cell.props.children : undefined;
    at += span;
  }
  return undefined;
}

const isFixed = (row: El) => /\btotal\b/.test(row.props.className ?? '');

/**
 * A table whose column headers sort it: the first click sorts ascending, the next descending.
 * Total rows stay at the bottom; rows grouped in a Fragment (a group and its companies) move together.
 */
export function Table({ children, ...rest }: Props) {
  const [sort, setSort] = useState<Sort | null>(null);
  const parts = Children.toArray(children).filter(isValidElement) as El[];

  const out = parts.map((part) => {
    if (part.type === 'thead') {
      return cloneElement(part, {}, Children.map(part.props.children, (tr) => {
        if (!isValidElement(tr)) return tr;
        let col = 0;
        return cloneElement(tr as El, {}, flat((tr as El).props.children).map((th) => {
          const span = Number(th.props.colSpan ?? 1), here = col;
          col += span;
          if (span !== 1 || textOf(th.props.children) === '') return th;
          const on = sort?.col === here ? sort.dir : null;
          const next = () => setSort(on === 'asc' ? { col: here, dir: 'desc' } : { col: here, dir: 'asc' });
          return cloneElement(th, {
            'aria-sort': on === 'asc' ? 'ascending' : on === 'desc' ? 'descending' : 'none',
            className: `${th.props.className ?? ''} sortable`.trim(),
          }, <button type="button" className="sorthead" onClick={next}>
            {th.props.children}<span className="sortmark" aria-hidden>{on === 'asc' ? '▲' : on === 'desc' ? '▼' : '↕'}</span>
          </button>);
        }));
      }));
    }
    if (part.type === 'tbody' && sort) {
      const blocks = Children.toArray(part.props.children).filter(isValidElement) as El[];
      const first = (b: El): El | undefined => (b.type === Fragment ? flat(b.props.children)[0] : b);
      const fixed = blocks.filter((b) => { const f = first(b); return !f || isFixed(f); });
      const moving = blocks.filter((b) => !fixed.includes(b));
      const keyed = moving.map((b, i) => ({ b, i, k: sortKey(textOf(cellAt(first(b)!, sort.col))) }));
      keyed.sort((x, y) => {
        if (x.k === null || y.k === null) return x.k === y.k ? x.i - y.i : x.k === null ? 1 : -1; // empty cells always last
        const c = compareKeys(x.k, y.k);
        return (sort.dir === 'asc' ? c : -c) || x.i - y.i;
      });
      return cloneElement(part, {}, [...keyed.map((x) => x.b), ...fixed]);
    }
    return part;
  });
  return <table {...rest}>{out}</table>;
}

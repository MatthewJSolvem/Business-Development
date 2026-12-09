import type { Row } from 'write-excel-file/browser';

/** A number shown in a table cell ("R 1,234", "−R 50", "116%", "12d") as a value Excel can add up, or null if it isn't one. */
export function cellNumber(text: string): { value: number; percent: boolean } | null {
  const t = text.trim().replace(/−/g, '-');
  const m = /^([+-]?)\s*R?\s*([+-]?)\s*([\d,]+(?:\.\d+)?)\s*(%|d|M|k)?$/.exec(t);
  if (!m) return null;
  const sign = m[1] === '-' || m[2] === '-' ? -1 : 1;
  let value = sign * Number(m[3].replace(/,/g, ''));
  if (m[4] === 'M') value *= 1_000_000;
  if (m[4] === 'k') value *= 1_000;
  if (m[4] === '%') return { value: value / 100, percent: true };
  return { value, percent: false };
}

/** The rows of an HTML table as Excel rows, exactly as shown (so the filters on screen apply). */
export function tableRows(table: HTMLTableElement): Row[] {
  return [...table.rows].map((tr) => [...tr.cells].flatMap((cell) => {
    // Leave out what only decorates the screen: group arrows and the sort marks in column headers.
    const shown = cell.cloneNode(true) as HTMLElement;
    shown.querySelectorAll('.sortmark').forEach((m) => m.remove());
    const text = (shown.textContent ?? '').replace(/\s+/g, ' ').replace(/^[▸▾▶▼›]\s*/, '').trim();
    const head = cell.tagName === 'TH' && tr.parentElement?.tagName === 'THEAD';
    const n = head ? null : cellNumber(text);
    const first = n
      ? { value: n.value, type: Number, format: n.percent ? '0%' : Number.isInteger(n.value) ? '#,##0' : '#,##0.00', fontWeight: tr.classList.contains('total') || tr.parentElement?.tagName === 'TFOOT' ? 'bold' as const : undefined }
      : { value: text, type: String, fontWeight: head || tr.classList.contains('total') || tr.parentElement?.tagName === 'TFOOT' ? 'bold' as const : undefined };
    // Keep columns lined up when a cell spans several.
    return [first, ...Array.from({ length: Math.max(0, cell.colSpan - 1) }, () => null)];
  }));
}

/** Sheet names: at most 31 characters, none of : \ / ? * [ ], and unique. */
export function sheetNames(titles: string[]): string[] {
  const used = new Set<string>();
  return titles.map((t, i) => {
    const base = (t.replace(/[:\\/?*[\]]/g, ' ').trim() || `Table ${i + 1}`).slice(0, 28);
    let name = base, n = 2;
    while (used.has(name.toLowerCase())) name = `${base} ${n++}`;
    used.add(name.toLowerCase());
    return name;
  });
}

/** Every visible table on the page, one sheet each, named after its card heading. */
export async function exportPageToExcel(root: HTMLElement, pageTitle: string, today: string): Promise<number> {
  const tables = [...root.querySelectorAll('table')].filter((t) => t.rows.length > 1);
  if (!tables.length) return 0;
  const titles = tables.map((t) => t.closest('section')?.querySelector('h2')?.textContent ?? t.closest('section')?.getAttribute('aria-label') ?? pageTitle);
  const names = sheetNames(titles);
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  await writeXlsxFile(tables.map((t, i) => ({ data: tableRows(t), sheet: names[i] }))).toFile(`${pageTitle} ${today}.xlsx`);
  return tables.length;
}

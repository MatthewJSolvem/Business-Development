import { ALIASES, MUNICIPALITIES, type MunicipalityRow } from './municipalityData';
import type { Account } from './types';

export interface Place { lat: number; lon: number; province: string | null; source: 'address' | 'municipality' }

const PROVINCE_ALIASES: Record<string, string> = {
  ec: 'Eastern Cape', fs: 'Free State', gp: 'Gauteng', gt: 'Gauteng', kzn: 'KwaZulu-Natal', nl: 'KwaZulu-Natal', lp: 'Limpopo', lim: 'Limpopo',
  mp: 'Mpumalanga', nw: 'North West', nc: 'Northern Cape', wc: 'Western Cape',
};

/** "Great Kei Local Municipality" and "Great Kei" both become "great kei". */
export function normaliseName(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(local|metropolitan|metro|district|municipality|municipal|city of|the|lm|dm|mm)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

function normaliseProvince(p: string | null): string | null {
  if (!p) return null;
  const k = p.trim().toLowerCase().replace(/[^a-z]/g, '');
  const hit = Object.values(PROVINCE_ALIASES).find((v) => v.toLowerCase().replace(/[^a-z]/g, '') === k);
  return hit ?? PROVINCE_ALIASES[k] ?? null;
}

/** Spaces and punctuation removed, so "Z F Mgcawu", "ZF Mgcawu" and "O.R.Tambo" match their usual spellings. */
const compact = (n: string) => n.replace(/ /g, '');
const namesOf = (m: MunicipalityRow) => [m[1], ...(ALIASES[m[0]] ?? [])].map((x) => compact(normaliseName(x)));

const levelHint = (name: string): MunicipalityRow[2] | null =>
  /\bdistrict\b/i.test(name) ? 'District' : /\bmetro(politan)?\b/i.test(name) ? 'Metro' : /\blocal\b/i.test(name) ? 'Local' : null;

function codeOf(m: MunicipalityRow) { return m[0]; }

/**
 * Where to pin an account: its own address coordinates when Dataverse has them, otherwise the centre of the
 * municipality it is, found by demarcation code or by name (using the province and level to tell same-named ones apart).
 */
export function locate(a: Pick<Account, 'name' | 'province' | 'level' | 'demarcationCode' | 'latitude' | 'longitude'>): Place | null {
  const province = normaliseProvince(a.province);
  if (a.latitude != null && a.longitude != null) return { lat: a.latitude, lon: a.longitude, province, source: 'address' };
  const pick = (m: MunicipalityRow): Place => ({ lat: m[4], lon: m[5], province: m[3], source: 'municipality' });
  const code = a.demarcationCode?.trim().toUpperCase();
  const byCode = code ? MUNICIPALITIES.find((m) => codeOf(m) === code) : undefined;
  if (byCode) return pick(byCode);
  const want = normaliseName(a.name);
  if (!want) return null;
  const narrow = (list: MunicipalityRow[]) => {
    let l = list;
    if (l.length > 1 && province) l = l.filter((m) => m[3] === province);
    const lvl = levelHint(a.name) ?? a.level;
    if (l.length > 1 && lvl) l = l.filter((m) => m[2] === lvl);
    if (l.length > 1 && !lvl) { const locals = l.filter((m) => m[2] !== 'District'); if (locals.length) l = locals; }
    return l.length === 1 ? l[0] : null;
  };
  const exact = narrow(MUNICIPALITIES.filter((m) => namesOf(m).includes(compact(want))));
  if (exact) return pick(exact);
  // Names like "Great Kei Municipality - Komga office": a known municipality name inside the account name.
  const inside = narrow(MUNICIPALITIES.filter((m) => [m[1], ...(ALIASES[m[0]] ?? [])].some((x) => { const n = normaliseName(x); return n.length >= 4 && ` ${want} `.includes(` ${n} `); })));
  return inside ? pick(inside) : null;
}

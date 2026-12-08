import { describe, expect, it } from 'vitest';
import { locate, normaliseName } from '../../src/domain/locate';
import { MUNICIPALITIES } from '../../src/domain/municipalityData';

const acc = (name: string, more: Partial<Parameters<typeof locate>[0]> = {}) =>
  ({ name, province: null, level: null, demarcationCode: null, latitude: null, longitude: null, ...more });

describe('Placing municipalities on the map', () => {
  it('holds all 257 municipalities', () => {
    expect(MUNICIPALITIES).toHaveLength(257);
    expect(MUNICIPALITIES.filter((m) => m[2] === 'Metro')).toHaveLength(8);
  });

  it('prefers the address coordinates in Dataverse', () => {
    expect(locate(acc('Great Kei Local Municipality', { latitude: -1, longitude: 2 }))).toMatchObject({ lat: -1, lon: 2, source: 'address' });
  });

  it('finds a municipality by demarcation code, then by name', () => {
    expect(locate(acc('Anything', { demarcationCode: 'ec123' }))).toMatchObject({ province: 'Eastern Cape', source: 'municipality' });
    const p = locate(acc('Great Kei Local Municipality'))!;
    expect(p.lat).toBeCloseTo(-32.68, 1);
    expect(locate(acc('City of Johannesburg Metropolitan Municipality'))?.province).toBe('Gauteng');
    expect(locate(acc('Nelson Mandela Bay Metro'))?.province).toBe('Eastern Cape');
  });

  it('tells same-named municipalities apart by province', () => {
    expect(locate(acc('Emalahleni Local Municipality'))).toBeNull();
    expect(locate(acc('Emalahleni Local Municipality', { province: 'Mpumalanga' }))?.lat).toBeCloseTo(-26.0, 0);
    expect(locate(acc('Emalahleni Local Municipality', { province: 'EC' }))?.lat).toBeCloseTo(-31.6, 0);
  });

  it('finds a municipality named inside a longer account name, and gives up on unknown names', () => {
    expect(locate(acc('Senqu Municipality - Lady Grey office'))?.province).toBe('Eastern Cape');
    expect(locate(acc('Karoo Water Board'))).toBeNull();
  });

  it('normalises names', () => {
    expect(normaliseName('Great Kei Local Municipality')).toBe('great kei');
    expect(normaliseName('City of Cape Town')).toBe('cape town');
  });
});

describe('Municipality names used in the cold-calling workbook', () => {
  it.each([
    ['KSD LM', 'Eastern Cape'], ['Dr Beyers Naudé LM', 'Eastern Cape'], ['OR Tambo DM', 'Eastern Cape'], ['ZF Mgcawu District', 'Northern Cape'],
    ['Khai-Ma LM', 'Northern Cape'], ['Koukamma LM', 'Eastern Cape'], ['Garden Route DM', 'Western Cape'], ['JB Marks LM', 'North West'],
  ])('places %s', (name, province) => {
    expect(locate({ name, province, level: null, demarcationCode: null, latitude: null, longitude: null })?.province).toBe(province);
  });
  it('tells the Mpumalanga local from the Northern Cape district called Pixley ka Seme', () => {
    const at = (province: string, level: 'Local' | 'District') => locate({ name: `Pixley ka Seme ${level === 'Local' ? 'LM' : 'DM'}`, province, level, demarcationCode: null, latitude: null, longitude: null });
    expect(at('Mpumalanga', 'Local')?.province).toBe('Mpumalanga');
    expect(at('Northern Cape', 'District')?.province).toBe('Northern Cape');
  });
});

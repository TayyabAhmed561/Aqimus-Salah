import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createCitySearch, normalize, type CityIndex } from '../src/index.js';

const index = JSON.parse(
  readFileSync(new URL('../../../data/cities.min.json', import.meta.url), 'utf8'),
) as CityIndex;
const cities = createCitySearch(index);
const labels = (q: string, n = 3) => cities.search(q, n).map((c) => c.label);

describe('normalize', () => {
  it('drops accents, case and punctuation', () => {
    expect(normalize('São Paulo')).toBe('sao paulo');
    expect(normalize('  Reykjavík!! ')).toBe('reykjavik');
    expect(normalize('الرياض')).toBe('الرياض');
  });
});

describe('city search (real GeoNames index)', () => {
  it('is sorted by population and covers the world', () => {
    expect(index.cities.length).toBeGreaterThan(30_000);
    for (let i = 1; i < 500; i++)
      expect(index.cities[i - 1]![7]).toBeGreaterThanOrEqual(index.cities[i]![7]);
  });

  it('ranks the largest prefix match first, with IANA zones', () => {
    const [toronto] = cities.search('toronto');
    expect(toronto).toMatchObject({ name: 'Toronto', cc: 'CA', tz: 'America/Toronto' });
    expect(toronto!.label).toBe('Toronto, Ontario, Canada');
    expect(labels('london', 1)).toEqual(['London, England, United Kingdom']);
  });

  it('narrows by region or country after a comma', () => {
    expect(labels('london, canada', 1)).toEqual(['London, Ontario, Canada']);
    expect(labels('london, on', 1)).toEqual(['London, Ontario, Canada']);
    expect(labels('springfield, illinois', 1)[0]).toMatch(/^Springfield, Illinois/);
  });

  it('matches without accents and on later words', () => {
    expect(labels('sao paulo', 1)[0]).toMatch(/^São Paulo/);
    expect(labels('paulo', 5).some((l) => l.startsWith('São Paulo'))).toBe(true);
    expect(cities.search('')).toEqual([]);
    expect(cities.search('zzzzqqq')).toEqual([]);
  });

  it('finds the nearest city for "use my location"', () => {
    expect(cities.nearest(43.65, -79.38)?.name).toBe('Toronto');
    expect(cities.nearest(21.42, 39.83)?.cc).toBe('SA'); // Makkah
  });
});

/**
 * GeoNames → data/cities.min.json, the client-side city search index (PLAN.md §3).
 *
 *   pnpm build:cities            # uses data/raw/ if present, downloads otherwise
 *
 * Source: GeoNames (https://www.geonames.org), CC BY 4.0. Cities with
 * population ≥ 15,000. Raw files are kept in data/raw/ (gitignored); the
 * generated index is committed so the site builds without network access.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import type { CityIndex } from '../packages/core/src/index.js';

const root = fileURLToPath(new URL('../data/', import.meta.url));
const raw = `${root}raw/`;
const BASE = 'https://download.geonames.org/export/dump/';

async function ensure(file: string): Promise<void> {
  if (existsSync(raw + file)) return;
  mkdirSync(raw, { recursive: true });
  console.log(`downloading ${file}`);
  const res = await fetch(BASE + file);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  writeFileSync(raw + file, Buffer.from(await res.arrayBuffer()));
}

await ensure('cities15000.zip');
await ensure('admin1CodesASCII.txt');
await ensure('countryInfo.txt');
if (!existsSync(`${raw}cities15000.txt`)) {
  execFileSync('unzip', ['-o', '-q', 'cities15000.zip'], { cwd: raw });
}

const rows = (file: string) =>
  readFileSync(raw + file, 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split('\t'));

const countries = Object.fromEntries(rows('countryInfo.txt').map((r) => [r[0]!, r[4]!]));
const admin1 = new Map(rows('admin1CodesASCII.txt').map((r) => [r[0]!, r[1]!]));

const zones: string[] = [];
const zoneIndex = new Map<string, number>();
const zoneId = (tz: string) => {
  if (!zoneIndex.has(tz)) zoneIndex.set(tz, zones.push(tz) - 1);
  return zoneIndex.get(tz)!;
};

// geonames columns: 1 name, 2 asciiname, 4 lat, 5 lng, 8 country, 10 admin1, 14 population, 17 tz
const cities: CityIndex['cities'] = rows('cities15000.txt')
  .filter((r) => r[17])
  .map((r) => {
    const cc = r[8]!;
    return [
      r[1]!,
      r[2] === r[1] ? '' : r[2]!,
      admin1.get(`${cc}.${r[10]}`) ?? '',
      cc,
      Math.round(Number(r[4]) * 100) / 100,
      Math.round(Number(r[5]) * 100) / 100,
      zoneId(r[17]!),
      Number(r[14]),
    ] as CityIndex['cities'][number];
  })
  .sort((a, b) => b[7] - a[7]); // most populous first: search results are already ranked

const usedCountries = Object.fromEntries(
  [...new Set(cities.map((c) => c[3]))].sort().map((cc) => [cc, countries[cc] ?? cc]),
);

const index: CityIndex = {
  attribution: 'GeoNames (geonames.org), CC BY 4.0',
  countries: usedCountries,
  zones,
  cities,
};
const json = JSON.stringify(index);
writeFileSync(`${root}cities.min.json`, json);
console.log(
  `${cities.length} cities, ${zones.length} zones: ` +
    `${(json.length / 1024 / 1024).toFixed(2)} MB, ${(gzipSync(json).length / 1024 / 1024).toFixed(2)} MB gzipped`,
);

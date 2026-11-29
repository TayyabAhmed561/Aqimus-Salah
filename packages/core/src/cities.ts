/**
 * Client-side city search over the GeoNames index built by scripts/build-cities.ts.
 * Pure: the index is passed in, so nothing about a user's location leaves the device.
 */

import { roundCoord, type LocatedSettings, type Settings } from './settings.js';

/** [name, asciiName ('' if same), admin1, countryCode, lat, lng, zoneIndex, population] */
export type CityRow = [string, string, string, string, number, number, number, number];

export interface CityIndex {
  attribution: string;
  countries: Record<string, string>;
  zones: string[];
  /** Sorted by population, largest first. */
  cities: CityRow[];
}

export interface City {
  name: string;
  admin1: string;
  country: string;
  cc: string;
  lat: number;
  lng: number;
  tz: string;
  population: number;
  /** "Toronto, Ontario, Canada": repeated parts dropped ("Singapore, Singapore" → "Singapore"). */
  label: string;
}

/** Lowercase, accents removed, punctuation → spaces: "São Paulo" → "sao paulo". */
export function normalize(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function toCity(index: CityIndex, [name, , admin1, cc, lat, lng, zone, population]: CityRow): City {
  const country = index.countries[cc] ?? cc;
  const label = [...new Set([name, admin1, country].filter(Boolean))].join(', ');
  return { name, admin1, country, cc, lat, lng, tz: index.zones[zone] ?? 'UTC', population, label };
}

export interface CitySearch {
  /** Prefix matches first, then word matches, each by population. "london, ca" narrows by region/country. */
  search(query: string, limit?: number): City[];
  nearest(lat: number, lng: number): City | null;
}

export function createCitySearch(index: CityIndex): CitySearch {
  // Normalized once: names to match on, and "admin1 country code" to narrow by.
  const names = index.cities.map((c) => [normalize(c[0]), normalize(c[1])]);
  const places = index.cities.map((c) =>
    normalize(`${c[2]} ${index.countries[c[3]] ?? ''} ${c[3]}`),
  );

  return {
    search(query, limit = 8) {
      const [cityPart = '', ...rest] = query.split(',');
      const q = normalize(cityPart);
      if (!q) return [];
      const where = rest.map(normalize).filter(Boolean);
      const prefix: number[] = [];
      const word: number[] = [];
      for (let i = 0; i < names.length && prefix.length < limit; i++) {
        const place = ` ${places[i]}`;
        if (!where.every((w) => place.includes(` ${w}`))) continue;
        const candidates = names[i]!.filter(Boolean);
        if (candidates.some((n) => n.startsWith(q))) prefix.push(i);
        else if (word.length < limit && candidates.some((n) => n.includes(` ${q}`))) word.push(i);
      }
      return [...prefix, ...word].slice(0, limit).map((i) => toCity(index, index.cities[i]!));
    },

    nearest(lat, lng) {
      let best = -1;
      let bestDist = Infinity;
      const cosLat = Math.cos((lat * Math.PI) / 180);
      index.cities.forEach((c, i) => {
        // Equirectangular distance is plenty to pick the nearest city label.
        const d = (c[4] - lat) ** 2 + ((c[5] - lng) * cosLat) ** 2;
        if (d < bestDist) [best, bestDist] = [i, d];
      });
      return best < 0 ? null : toCity(index, index.cities[best]!);
    },
  };
}

/** Settings moved to a city: its coordinates, zone, country and label. */
export function withCity(s: Settings, city: City): LocatedSettings {
  return {
    ...s,
    lat: roundCoord(city.lat),
    lng: roundCoord(city.lng),
    tz: city.tz,
    cc: city.cc,
    loc: city.label.slice(0, 60),
  };
}

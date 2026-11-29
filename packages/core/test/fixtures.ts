import { DateTime } from 'luxon';
import { SITE as CONFIG_SITE } from '../../../config/site.js';
import {
  decode,
  isLocated,
  type CalEvent,
  type LocatedSettings,
  type SiteInfo,
} from '../src/index.js';

/** The real config, with the anchor date pinned so name expectations never move. */
export const SITE: SiteInfo = { ...CONFIG_SITE, anchorDate: '2027-01-01' };

export interface City {
  key: string;
  lat: number;
  lng: number;
  tz: string;
  cc: string;
  loc: string;
}

/** §5.5 edge-case cities. */
export const CITIES: City[] = [
  { key: 'toronto', lat: 43.65, lng: -79.38, tz: 'America/Toronto', cc: 'CA', loc: 'Toronto, ON' },
  { key: 'london', lat: 51.51, lng: -0.13, tz: 'Europe/London', cc: 'GB', loc: 'London' },
  { key: 'sydney', lat: -33.87, lng: 151.21, tz: 'Australia/Sydney', cc: 'AU', loc: 'Sydney' },
  { key: 'riyadh', lat: 24.71, lng: 46.68, tz: 'Asia/Riyadh', cc: 'SA', loc: 'Riyadh' },
  { key: 'karachi', lat: 24.86, lng: 67.01, tz: 'Asia/Karachi', cc: 'PK', loc: 'Karachi' },
  { key: 'jakarta', lat: -6.21, lng: 106.85, tz: 'Asia/Jakarta', cc: 'ID', loc: 'Jakarta' },
  { key: 'kolkata', lat: 22.57, lng: 88.36, tz: 'Asia/Kolkata', cc: 'IN', loc: 'Kolkata' },
  { key: 'tehran', lat: 35.69, lng: 51.39, tz: 'Asia/Tehran', cc: 'IR', loc: 'Tehran' },
  { key: 'kathmandu', lat: 27.72, lng: 85.32, tz: 'Asia/Kathmandu', cc: 'NP', loc: 'Kathmandu' },
  { key: 'edinburgh', lat: 55.95, lng: -3.19, tz: 'Europe/London', cc: 'GB', loc: 'Edinburgh' },
  { key: 'oslo', lat: 59.91, lng: 10.75, tz: 'Europe/Oslo', cc: 'NO', loc: 'Oslo' },
  {
    key: 'reykjavik',
    lat: 64.15,
    lng: -21.94,
    tz: 'Atlantic/Reykjavik',
    cc: 'IS',
    loc: 'Reykjavík',
  },
  { key: 'edmonton', lat: 53.55, lng: -113.49, tz: 'America/Edmonton', cc: 'CA', loc: 'Edmonton' },
  { key: 'auckland', lat: -36.85, lng: 174.76, tz: 'Pacific/Auckland', cc: 'NZ', loc: 'Auckland' },
  { key: 'apia', lat: -13.83, lng: -171.76, tz: 'Pacific/Apia', cc: 'WS', loc: 'Apia' },
  { key: 'singapore', lat: 1.29, lng: 103.85, tz: 'Asia/Singapore', cc: 'SG', loc: 'Singapore' },
  { key: 'nairobi', lat: -1.29, lng: 36.82, tz: 'Africa/Nairobi', cc: 'KE', loc: 'Nairobi' },
  { key: 'quito', lat: -0.18, lng: -78.47, tz: 'America/Guayaquil', cc: 'EC', loc: 'Quito' },
];

export function city(key: string): City {
  const c = CITIES.find((x) => x.key === key);
  if (!c) throw new Error(key);
  return c;
}

export function cityQuery(c: City, extra = ''): string {
  const p = new URLSearchParams({
    lat: String(c.lat),
    lng: String(c.lng),
    tz: c.tz,
    cc: c.cc,
    loc: c.loc,
  });
  return p.toString() + (extra ? `&${extra}` : '');
}

export function settingsFor(c: City, extra = ''): LocatedSettings {
  const s = decode(cityQuery(c, extra));
  if (!isLocated(s)) throw new Error('not located');
  return s;
}

export function localHHMM(d: Date, tz: string): string {
  return DateTime.fromJSDate(d, { zone: tz }).toFormat('HH:mm');
}

export function minutesOfDay(d: Date, tz: string): number {
  const dt = DateTime.fromJSDate(d, { zone: tz });
  return dt.hour * 60 + dt.minute;
}

/** The start/end of a timed event (fails the test for an all-day one). */
export function span(e: CalEvent): { start: Date; end: Date } {
  if (e.time.kind !== 'timed') throw new Error(`${e.uid} is all-day`);
  return e.time;
}

export function durationMinutes(e: CalEvent): number {
  const { start, end } = span(e);
  return (end.getTime() - start.getTime()) / 60_000;
}

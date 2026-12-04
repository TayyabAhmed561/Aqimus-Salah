import { IANAZone } from 'luxon';
import type { ClockTime } from './dates.js';

export const METHOD_IDS = [
  'auto',
  'isna',
  'mwl',
  'umm_al_qura',
  'egyptian',
  'karachi',
  'dubai',
  'qatar',
  'kuwait',
  'singapore',
  'jakim',
  'turkey',
  'france15',
  'uoif',
  'tehran',
  'moonsighting',
  'jafari',
] as const;
export type MethodId = (typeof METHOD_IDS)[number];
export type ConcreteMethodId = Exclude<MethodId, 'auto'>;

/** Per-prayer minute offsets, in the order of the `adj` param. */
export interface Adjustments {
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

export interface Extras {
  shurooq: boolean;
  ishraq: boolean;
  tahajjud: boolean;
  ramadan: boolean;
  fasts: boolean;
  fridayPrep: boolean;
}

export interface Settings {
  v: number;
  lat: number | null;
  lng: number | null;
  tz: string | null;
  loc: string;
  cc: string;
  method: MethodId;
  asr: 'std' | 'han';
  isha: 'std' | 'late';
  hlr: 'auto' | 'mid' | 'sev' | 'ang';
  adj: Adjustments;
  /** Jumuʿah clock time, or null to use Dhuhr time. */
  jumuah: ClockTime | null;
  /** Jumuʿah clock time while DST is in effect, or null to use `jumuah`. */
  jumuahSummer: ClockTime | null;
  jumuahOn: boolean;
  extras: Extras;
  /**
   * Days to shift the Umm al-Qura Hijri date by, for local moon sighting:
   * −1 when months start a day later locally, +1 when a day earlier.
   */
  hijriAdj: -1 | 0 | 1;
  /** Minutes before the event; 0 = at start. Sorted descending, unique. */
  reminders: number[];
  len: 10 | 15 | 20;
  vis: 'pri' | 'pub';
  busy: boolean;
  titleStyle: 'meaning' | 'name' | 'arabic';
  lang: 'en';
  /** A temporary feed for a trip: the calendar name says so, making it easy to hide later. */
  travel: boolean;
}

export type TitleStyle = Settings['titleStyle'];

/** Settings with a usable location: the only kind that can produce prayer times. */
export type LocatedSettings = Settings & { lat: number; lng: number; tz: string };

export function isLocated(s: Settings): s is LocatedSettings {
  return s.lat !== null && s.lng !== null && s.tz !== null;
}

/**
 * The defaults for settings version 1 (`v=1`). A link leaves out a value equal
 * to its default, so once links are public these values are frozen: changing
 * one means a new version with its own defaults, decoded by `v`.
 */
export const DEFAULTS: Readonly<Settings> = {
  v: 1,
  lat: null,
  lng: null,
  tz: null,
  loc: '',
  cc: '',
  method: 'auto',
  asr: 'std',
  isha: 'std',
  hlr: 'auto',
  adj: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  jumuah: null,
  jumuahSummer: null,
  jumuahOn: true,
  extras: {
    shurooq: false,
    ishraq: false,
    tahajjud: false,
    ramadan: true,
    fasts: false,
    fridayPrep: false,
  },
  hijriAdj: 0,
  reminders: [30, 10],
  len: 15,
  vis: 'pri',
  busy: true,
  titleStyle: 'meaning',
  lang: 'en',
  travel: false,
};

export function defaultSettings(): Settings {
  return structuredClone(DEFAULTS) as Settings;
}

// ── Codecs ───────────────────────────────────────────────────────────────────
// One entry per field: its URL param name, how to parse it (undefined = invalid,
// keep the default) and how to format it. decode() and encode() are loops over
// this table, so a field cannot be added without its codec.

interface Codec<T> {
  key: string;
  parse(raw: string): T | undefined;
  format(value: T): string;
}

const MAX_LOC = 60;
const MAX_REMINDERS = 5;
const MAX_REMINDER_MIN = 1440;
const ADJ_LIMIT = 30;
const ADJ_ORDER: (keyof Adjustments)[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const EXTRA_LETTERS: Record<keyof Extras, string> = {
  shurooq: 's',
  ishraq: 'i',
  tahajjud: 't',
  ramadan: 'r',
  fasts: 'f',
  fridayPrep: 'k',
};

export function roundCoord(n: number): number {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}

const oneOf = <T extends string>(key: string, values: readonly T[]): Codec<T> => ({
  key,
  parse: (raw) => ((values as readonly string[]).includes(raw) ? (raw as T) : undefined),
  format: (v) => v,
});

const flag = (key: string): Codec<boolean> => ({
  key,
  parse: (raw) => (raw === '1' ? true : raw === '0' ? false : undefined),
  format: (v) => (v ? '1' : '0'),
});

const coord = (key: string, limit: number): Codec<number | null> => ({
  key,
  parse: (raw) => {
    const n = raw.trim() === '' ? NaN : Number(raw);
    return Number.isFinite(n) && Math.abs(n) <= limit ? roundCoord(n) : undefined;
  },
  format: (v) => (v === null ? '' : v.toFixed(2)),
});

const clock = (key: string): Codec<ClockTime | null> => ({
  key,
  parse: (raw) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
    if (!m) return undefined;
    const hour = Number(m[1]);
    const minute = Number(m[2]);
    return hour <= 23 && minute <= 59 ? { hour, minute } : undefined;
  },
  format: (v) =>
    v === null ? '' : `${String(v.hour).padStart(2, '0')}:${String(v.minute).padStart(2, '0')}`,
});

const CODECS: { [K in keyof Settings]: Codec<Settings[K]> } = {
  v: {
    key: 'v',
    parse: (raw) => (/^[1-9]\d*$/.test(raw) ? Number(raw) : undefined),
    format: String,
  },
  lat: coord('lat', 90),
  lng: coord('lng', 180),
  tz: {
    key: 'tz',
    parse: (raw) => (IANAZone.isValidZone(raw) ? raw : undefined),
    format: (v) => v ?? '',
  },
  loc: {
    key: 'loc',
    // Strip control characters, collapse whitespace, cap length (by code points).
    parse: (raw) => {
      const cleaned = raw
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return Array.from(cleaned).slice(0, MAX_LOC).join('').trim();
    },
    format: (v) => v,
  },
  cc: {
    key: 'cc',
    parse: (raw) => {
      const cc = raw.trim().toUpperCase();
      return /^[A-Z]{2}$/.test(cc) ? cc : undefined;
    },
    format: (v) => v,
  },
  method: oneOf('m', METHOD_IDS),
  asr: oneOf('asr', ['std', 'han']),
  isha: oneOf('isha', ['std', 'late']),
  hlr: oneOf('hlr', ['auto', 'mid', 'sev', 'ang']),
  adj: {
    key: 'adj',
    // Each position is parsed on its own; a bad entry stays 0, out-of-range values are clamped.
    parse: (raw) => {
      const parts = raw.split(',');
      const adj = { ...DEFAULTS.adj };
      ADJ_ORDER.forEach((k, i) => {
        const t = parts[i]?.trim() ?? '';
        if (/^[+-]?\d+$/.test(t)) adj[k] = Math.max(-ADJ_LIMIT, Math.min(ADJ_LIMIT, Number(t)));
      });
      return adj;
    },
    format: (v) => ADJ_ORDER.map((k) => v[k]).join(','),
  },
  jumuah: clock('j'),
  jumuahSummer: clock('js'),
  jumuahOn: flag('jo'),
  extras: {
    key: 'x',
    parse: (raw) => {
      const extras = { ...DEFAULTS.extras };
      for (const k of Object.keys(EXTRA_LETTERS) as (keyof Extras)[]) {
        extras[k] = raw.includes(EXTRA_LETTERS[k]);
      }
      return extras;
    },
    format: (v) =>
      (Object.keys(EXTRA_LETTERS) as (keyof Extras)[])
        .filter((k) => v[k])
        .map((k) => EXTRA_LETTERS[k])
        .join(''),
  },
  hijriAdj: {
    key: 'hj',
    parse: (raw) => (/^-?[01]$/.test(raw) ? ((Number(raw) || 0) as -1 | 0 | 1) : undefined),
    format: String,
  },
  reminders: {
    key: 'rem',
    // "" means no reminders; a list with nothing valid in it falls back to the default.
    parse: (raw) => {
      if (raw.trim() === '') return [];
      const valid = raw
        .split(',')
        .map((t) => t.trim())
        .filter((t) => /^\d+$/.test(t))
        .map(Number)
        .filter((n) => n <= MAX_REMINDER_MIN);
      if (valid.length === 0) return undefined;
      return [...new Set(valid)].sort((a, b) => b - a).slice(0, MAX_REMINDERS);
    },
    format: (v) => v.join(','),
  },
  len: {
    key: 'len',
    parse: (raw) =>
      raw === '10' || raw === '15' || raw === '20' ? (Number(raw) as 10 | 15 | 20) : undefined,
    format: String,
  },
  vis: oneOf('vis', ['pri', 'pub']),
  busy: flag('busy'),
  titleStyle: oneOf('ts', ['meaning', 'name', 'arabic']),
  lang: oneOf('lang', ['en']),
  travel: flag('tr'),
};

const FIELDS = Object.keys(CODECS) as (keyof Settings)[];

/**
 * Written into every link even at their default: the version, and every choice
 * that moves prayer times. A subscriber's times then never change because a
 * default did. (`method` and `hlr` are written resolved: see `pinChoices()`.)
 */
const ALWAYS_WRITTEN: ReadonlySet<keyof Settings> = new Set([
  'v',
  'method',
  'asr',
  'isha',
  'hlr',
  'adj',
]);

function decodeField<K extends keyof Settings>(s: Settings, field: K, p: URLSearchParams): void {
  const raw = p.get(CODECS[field].key);
  if (raw === null) return;
  const value = CODECS[field].parse(raw);
  if (value !== undefined) s[field] = value;
}

function encodeField<K extends keyof Settings>(s: Settings, field: K): string | null {
  const { key, format } = CODECS[field];
  const value = format(s[field]);
  const omit = !ALWAYS_WRITTEN.has(field) && value === format(DEFAULTS[field]);
  return omit ? null : `${key}=${encodeValue(value)}`;
}

/**
 * Forgiving decoder: unknown params are ignored and invalid values fall back to
 * defaults. Never throws. Use `isLocated()` to check the location is usable.
 */
export function decode(input: URLSearchParams | string): Settings {
  const p = typeof input === 'string' ? new URLSearchParams(input) : input;
  const s = defaultSettings();
  for (const field of FIELDS) decodeField(s, field, p);
  return s;
}

/**
 * Encode settings as a query string (no leading "?"). The version and the
 * time-affecting choices are always written; anything else is left out when
 * it equals its default. The order is fixed, so the result doubles as a cache key.
 */
export function encode(s: Settings): string {
  return FIELDS.map((field) => encodeField(s, field))
    .filter((part) => part !== null)
    .join('&');
}

/** Canonical key for caching: decode-then-encode, so equivalent URLs share a key. */
export function normalizedKey(input: URLSearchParams | string): string {
  return encode(decode(input));
}

/**
 * Percent-encode a query value, but keep `,` `:` `/` literal (they are legal in
 * a query string) and spaces as `+`, so links stay short and readable.
 */
function encodeValue(v: string): string {
  return encodeURIComponent(v)
    .replace(/%2C/gi, ',')
    .replace(/%3A/gi, ':')
    .replace(/%2F/gi, '/')
    .replace(/%20/g, '+');
}

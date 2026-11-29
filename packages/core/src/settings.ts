import { IANAZone } from 'luxon';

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
  'turkey',
  'tehran',
  'moonsighting',
  'jafari',
] as const;
export type MethodId = (typeof METHOD_IDS)[number];
export type ConcreteMethodId = Exclude<MethodId, 'auto'>;

export type AsrSetting = 'std' | 'han';
export type IshaSetting = 'std' | 'late';
export type HighLatRule = 'auto' | 'mid' | 'sev' | 'ang';
export type Visibility = 'pri' | 'pub';
export type TitleStyle = 'meaning' | 'name' | 'arabic';
export type EventLength = 10 | 15 | 20;
export type Lang = 'en';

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
  shurooq: boolean; // s
  ishraq: boolean; // i
  tahajjud: boolean; // t
  ramadan: boolean; // r
  fasts: boolean; // f
  fridayPrep: boolean; // k
}

export interface Settings {
  v: number;
  lat: number | null;
  lng: number | null;
  tz: string | null;
  loc: string;
  cc: string;
  method: MethodId;
  asr: AsrSetting;
  isha: IshaSetting;
  hlr: HighLatRule;
  adj: Adjustments;
  /** Jumuʿah time "HH:MM", or "" to use Dhuhr time. */
  jumuah: string;
  /** Jumuʿah time when DST is in effect, or "" to use `jumuah`. */
  jumuahSummer: string;
  jumuahOn: boolean;
  extras: Extras;
  /** Minutes before the event; 0 = at start. Sorted descending, unique. */
  reminders: number[];
  len: EventLength;
  vis: Visibility;
  busy: boolean;
  titleStyle: TitleStyle;
  lang: Lang;
}

export const SETTINGS_VERSION = 1;

export const DEFAULTS: Settings = {
  v: SETTINGS_VERSION,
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
  jumuah: '',
  jumuahSummer: '',
  jumuahOn: true,
  extras: {
    shurooq: false,
    ishraq: false,
    tahajjud: false,
    ramadan: true,
    fasts: false,
    fridayPrep: false,
  },
  reminders: [30, 10],
  len: 15,
  vis: 'pri',
  busy: true,
  titleStyle: 'meaning',
  lang: 'en',
};

const EXTRA_LETTERS: [keyof Extras, string][] = [
  ['shurooq', 's'],
  ['ishraq', 'i'],
  ['tahajjud', 't'],
  ['ramadan', 'r'],
  ['fasts', 'f'],
  ['fridayPrep', 'k'],
];

const ADJ_KEYS: (keyof Adjustments)[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

const MAX_LOC = 60;
const MAX_REMINDERS = 5;
const MAX_REMINDER_MIN = 1440;
const ADJ_LIMIT = 30;

export function cloneDefaults(): Settings {
  return {
    ...DEFAULTS,
    adj: { ...DEFAULTS.adj },
    extras: { ...DEFAULTS.extras },
    reminders: [...DEFAULTS.reminders],
  };
}

function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function parseCoord(value: string | null, limit: number): number | null {
  if (value === null || value.trim() === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > limit) return null;
  return roundCoord(n);
}

export function roundCoord(n: number): number {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}

function parseClock(value: string | null): string {
  if (value === null) return '';
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return '';
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return '';
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

function parseBool(value: string | null, fallback: boolean): boolean {
  if (value === '1') return true;
  if (value === '0') return false;
  return fallback;
}

function sanitizeLabel(value: string | null): string {
  if (value === null) return '';
  // Strip control characters, collapse whitespace, cap length (by code points).
  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(cleaned).slice(0, MAX_LOC).join('').trim();
}

function parseReminders(value: string | null): number[] {
  if (value === null) return [...DEFAULTS.reminders];
  if (value.trim() === '') return [];
  const out = new Set<number>();
  for (const part of value.split(',')) {
    const t = part.trim();
    if (!/^\d+$/.test(t)) continue;
    const n = Number(t);
    if (n <= MAX_REMINDER_MIN) out.add(n);
  }
  if (out.size === 0) return [...DEFAULTS.reminders];
  return [...out].sort((a, b) => b - a).slice(0, MAX_REMINDERS);
}

function parseAdj(value: string | null): Adjustments {
  const adj = { ...DEFAULTS.adj };
  if (value === null) return adj;
  const parts = value.split(',');
  ADJ_KEYS.forEach((key, i) => {
    const t = parts[i]?.trim() ?? '';
    if (!/^[+-]?\d+$/.test(t)) return;
    const n = Number(t);
    adj[key] = Math.max(-ADJ_LIMIT, Math.min(ADJ_LIMIT, n));
  });
  return adj;
}

function parseExtras(value: string | null): Extras {
  if (value === null) return { ...DEFAULTS.extras };
  const extras: Extras = {
    shurooq: false,
    ishraq: false,
    tahajjud: false,
    ramadan: false,
    fasts: false,
    fridayPrep: false,
  };
  for (const [key, letter] of EXTRA_LETTERS) {
    if (value.includes(letter)) extras[key] = true;
  }
  return extras;
}

function parseTz(value: string | null): string | null {
  if (value === null || value === '') return null;
  return IANAZone.isValidZone(value) ? value : null;
}

export interface DecodeResult {
  settings: Settings;
  /** False when lat, lng or tz is missing or invalid: the feed should say "link incomplete". */
  complete: boolean;
}

/**
 * Forgiving decoder: unknown params are ignored and invalid values fall back to
 * defaults. Never throws.
 */
export function decode(input: URLSearchParams | string): DecodeResult {
  const p = typeof input === 'string' ? new URLSearchParams(input) : input;
  const get = (k: string) => p.get(k);

  const len = Number(get('len'));
  const versionRaw = Number(get('v'));
  const cc = (get('cc') ?? '').trim().toUpperCase();

  const settings: Settings = {
    v: Number.isInteger(versionRaw) && versionRaw > 0 ? versionRaw : SETTINGS_VERSION,
    lat: parseCoord(get('lat'), 90),
    lng: parseCoord(get('lng'), 180),
    tz: parseTz(get('tz')),
    loc: sanitizeLabel(get('loc')),
    cc: /^[A-Z]{2}$/.test(cc) ? cc : '',
    method: oneOf(get('m'), METHOD_IDS, DEFAULTS.method),
    asr: oneOf(get('asr'), ['std', 'han'] as const, DEFAULTS.asr),
    isha: oneOf(get('isha'), ['std', 'late'] as const, DEFAULTS.isha),
    hlr: oneOf(get('hlr'), ['auto', 'mid', 'sev', 'ang'] as const, DEFAULTS.hlr),
    adj: parseAdj(get('adj')),
    jumuah: parseClock(get('j')),
    jumuahSummer: parseClock(get('js')),
    jumuahOn: parseBool(get('jo'), DEFAULTS.jumuahOn),
    extras: parseExtras(get('x')),
    reminders: parseReminders(get('rem')),
    len: len === 10 || len === 15 || len === 20 ? len : DEFAULTS.len,
    vis: oneOf(get('vis'), ['pri', 'pub'] as const, DEFAULTS.vis),
    busy: parseBool(get('busy'), DEFAULTS.busy),
    titleStyle: oneOf(get('ts'), ['meaning', 'name', 'arabic'] as const, DEFAULTS.titleStyle),
    lang: oneOf(get('lang'), ['en'] as const, DEFAULTS.lang),
  };

  return {
    settings,
    complete: settings.lat !== null && settings.lng !== null && settings.tz !== null,
  };
}

function extrasToLetters(e: Extras): string {
  return EXTRA_LETTERS.filter(([key]) => e[key])
    .map(([, letter]) => letter)
    .join('');
}

function adjToString(a: Adjustments): string {
  return ADJ_KEYS.map((k) => String(a[k])).join(',');
}

/**
 * Encode settings as a query string (no leading "?"). Params equal to their
 * default are left out; required params are always written. Output order is
 * fixed, so the result doubles as a normalized cache key.
 */
export function encode(s: Settings): string {
  const p = new URLSearchParams();
  const d = DEFAULTS;
  if (s.v !== d.v) p.set('v', String(s.v));
  if (s.lat !== null) p.set('lat', roundCoord(s.lat).toFixed(2));
  if (s.lng !== null) p.set('lng', roundCoord(s.lng).toFixed(2));
  if (s.tz !== null) p.set('tz', s.tz);
  if (s.loc) p.set('loc', s.loc);
  if (s.cc) p.set('cc', s.cc);
  if (s.method !== d.method) p.set('m', s.method);
  if (s.asr !== d.asr) p.set('asr', s.asr);
  if (s.isha !== d.isha) p.set('isha', s.isha);
  if (s.hlr !== d.hlr) p.set('hlr', s.hlr);
  const adj = adjToString(s.adj);
  if (adj !== adjToString(d.adj)) p.set('adj', adj);
  if (s.jumuah) p.set('j', s.jumuah);
  if (s.jumuahSummer) p.set('js', s.jumuahSummer);
  if (s.jumuahOn !== d.jumuahOn) p.set('jo', s.jumuahOn ? '1' : '0');
  const x = extrasToLetters(s.extras);
  if (x !== extrasToLetters(d.extras)) p.set('x', x);
  const rem = s.reminders.join(',');
  if (rem !== d.reminders.join(',')) p.set('rem', rem);
  if (s.len !== d.len) p.set('len', String(s.len));
  if (s.vis !== d.vis) p.set('vis', s.vis);
  if (s.busy !== d.busy) p.set('busy', s.busy ? '1' : '0');
  if (s.titleStyle !== d.titleStyle) p.set('ts', s.titleStyle);
  if (s.lang !== d.lang) p.set('lang', s.lang);
  return [...p].map(([k, v]) => `${k}=${encodeValue(v)}`).join('&');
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

/** Canonical key for caching: decode-then-encode, so equivalent URLs share a key. */
export function normalizedKey(input: URLSearchParams | string): string {
  return encode(decode(input).settings);
}

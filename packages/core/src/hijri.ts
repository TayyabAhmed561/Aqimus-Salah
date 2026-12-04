import { addDays, type LocalDate } from './dates.js';
import type { Settings } from './settings.js';

export interface HijriParts {
  year: number;
  month: number;
  day: number;
}

const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

/**
 * Hijri date (Umm al-Qura) for a Gregorian date. Local moon sighting may differ
 * by a day; the site must say so.
 */
export function hijriParts(d: LocalDate): HijriParts {
  const parts = formatter.formatToParts(new Date(Date.UTC(d.year, d.month - 1, d.day, 12)));
  const num = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return { year: num('year'), month: num('month'), day: num('day') };
}

/** The Hijri date as the user keeps it: Umm al-Qura, shifted by their moon-sighting adjustment. */
export function localHijri(d: LocalDate, s: Pick<Settings, 'hijriAdj'>): HijriParts {
  return hijriParts(addDays(d, s.hijriAdj));
}

export const HIJRI_MONTHS = [
  'Muḥarram',
  'Ṣafar',
  'Rabīʿ al-Awwal',
  'Rabīʿ al-Thānī',
  'Jumādā al-Ūlā',
  'Jumādā al-Ākhirah',
  'Rajab',
  'Shaʿbān',
  'Ramaḍān',
  'Shawwāl',
  'Dhū al-Qaʿdah',
  'Dhū al-Ḥijjah',
] as const;

const RAMADAN = 9;
const SHAWWAL = 10;
const DHUL_HIJJAH = 12;

export const isRamadan = (h: HijriParts) => h.month === RAMADAN;

/** 13, 14 or 15 of the Hijri month ("white days"). */
export const isWhiteDay = (h: HijriParts) => h.day >= 13 && h.day <= 15;

/**
 * Days that never get a voluntary-fast reminder: Ramadan itself, the two Eids
 * and the days of tashrīq (11–13 Dhul-Hijjah).
 * TODO(scholar review): confirm this list.
 */
export function isNoFastReminderDay(h: HijriParts): boolean {
  if (isRamadan(h)) return true;
  if (h.month === SHAWWAL && h.day === 1) return true;
  return h.month === DHUL_HIJJAH && h.day >= 10 && h.day <= 13;
}

export function hijriLabel(h: HijriParts): string {
  return `${h.day} ${HIJRI_MONTHS[h.month - 1] ?? ''}`;
}

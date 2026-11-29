import type { LocalDate } from './dates.js';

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
  const num = (type: string) => {
    const p = parts.find((x) => x.type === type);
    return p ? parseInt(p.value, 10) : NaN;
  };
  return { year: num('year') || num('relatedYear'), month: num('month'), day: num('day') };
}

export const RAMADAN = 9;
export const SHAWWAL = 10;
export const DHUL_HIJJAH = 12;

export function isRamadan(d: LocalDate): boolean {
  return hijriParts(d).month === RAMADAN;
}

/** 13, 14 or 15 of the Hijri month ("white days"). */
export function isWhiteDay(d: LocalDate): boolean {
  const { day } = hijriParts(d);
  return day >= 13 && day <= 15;
}

/**
 * Days on which voluntary fasting is not offered as a reminder: the two Eids
 * and the days of tashrīq (11–13 Dhul-Hijjah).
 * TODO(scholar review): confirm this list.
 */
export function isNoFastReminderDay(d: LocalDate): boolean {
  const h = hijriParts(d);
  if (h.month === SHAWWAL && h.day === 1) return true;
  if (h.month === DHUL_HIJJAH && h.day >= 10 && h.day <= 13) return true;
  return false;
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

export function hijriMonthName(month: number): string {
  return HIJRI_MONTHS[month - 1] ?? '';
}

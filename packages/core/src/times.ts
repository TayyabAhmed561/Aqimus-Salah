import { Coordinates, PrayerTimes, SunnahTimes } from 'adhan';
import { addDays, daysBetween, localDateOf, type LocalDate } from './dates.js';
import { buildParams } from './methods.js';
import type { Settings } from './settings.js';

export const ISHRAQ_AFTER_SUNRISE_MIN = 20;

export interface PrayerDay {
  date: LocalDate;
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
  /** Sunrise + 20 minutes. */
  ishraq: Date;
  /** Start of the last third of the night that ends at this date's Fajr. */
  tahajjud: Date;
}

export type LocatedSettings = Settings & { lat: number; lng: number; tz: string };

export function isLocated(s: Settings): s is LocatedSettings {
  return s.lat !== null && s.lng !== null && s.tz !== null;
}

/**
 * adhan reads the runtime-local Y/M/D of the Date it's given. Build one with
 * the local constructor so the components are exactly `d`, regardless of the
 * server's timezone.
 */
function adhanDate(d: LocalDate): Date {
  return new Date(d.year, d.month - 1, d.day, 12);
}

/**
 * adhan computes the solar day for the given date at the location's longitude,
 * which near the date line can fall on the neighbouring *local* date. Find the
 * adhan date whose Dhuhr lands on the requested local date.
 */
function prayerTimesFor(
  date: LocalDate,
  coords: Coordinates,
  s: LocatedSettings,
): { pt: PrayerTimes; adhanDay: LocalDate } {
  const params = buildParams(s);
  let day = date;
  let pt = new PrayerTimes(coords, adhanDate(day), params);
  const shift = daysBetween(date, localDateOf(pt.dhuhr, s.tz));
  if (shift !== 0) {
    day = addDays(date, -shift);
    pt = new PrayerTimes(coords, adhanDate(day), params);
  }
  return { pt, adhanDay: day };
}

const valid = (d: Date) => !Number.isNaN(d.getTime());

/**
 * Compute prayer times for one local calendar date at the location.
 * Returns null only if adhan cannot produce valid times (should not happen
 * with the polar-circle resolution enabled).
 */
export function computeDay(date: LocalDate, s: LocatedSettings): PrayerDay | null {
  const coords = new Coordinates(s.lat, s.lng);
  const { pt, adhanDay } = prayerTimesFor(date, coords, s);
  const prev = new PrayerTimes(coords, adhanDate(addDays(adhanDay, -1)), buildParams(s));
  const tahajjud = new SunnahTimes(prev).lastThirdOfTheNight;
  const ishraq = new Date(pt.sunrise.getTime() + ISHRAQ_AFTER_SUNRISE_MIN * 60_000);

  const day: PrayerDay = {
    date,
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
    ishraq,
    tahajjud,
  };
  const all = [day.fajr, day.sunrise, day.dhuhr, day.asr, day.maghrib, day.isha, ishraq, tahajjud];
  return all.every(valid) ? day : null;
}

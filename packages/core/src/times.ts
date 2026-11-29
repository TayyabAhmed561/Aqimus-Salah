import { type CalculationParameters, Coordinates, PrayerTimes, SunnahTimes } from 'adhan';
import { addDays, addMinutes, daysBetween, localDateOf, type LocalDate } from './dates.js';
import { buildParams } from './methods.js';
import type { LocatedSettings } from './settings.js';

export const ISHRAQ_AFTER_SUNRISE_MIN = 20;

export interface PrayerDay {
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

/**
 * adhan reads the runtime-local Y/M/D of the Date it is given. Build one with
 * the local constructor so the components are exactly `d`, whatever the
 * server's timezone.
 */
function adhanDate(d: LocalDate): Date {
  return new Date(d.year, d.month - 1, d.day, 12);
}

/**
 * adhan computes the solar day for the given date at the location's longitude,
 * which near the date line can be the neighbouring *local* date (Apia, UTC+13).
 * Return the adhan date whose Dhuhr lands on the requested local date.
 */
function solarDayFor(
  date: LocalDate,
  coords: Coordinates,
  params: CalculationParameters,
  tz: string,
): LocalDate {
  const probe = new PrayerTimes(coords, adhanDate(date), params);
  return addDays(date, -daysBetween(date, localDateOf(probe.dhuhr, tz)));
}

const isValid = (d: Date) => !Number.isNaN(d.getTime());

/**
 * Prayer times for one local calendar date at the location. Returns null only
 * if adhan cannot produce valid times, so one bad day never breaks a feed.
 */
export function computeDay(date: LocalDate, s: LocatedSettings): PrayerDay | null {
  const coords = new Coordinates(s.lat, s.lng);
  const params = buildParams(s);
  const solarDay = solarDayFor(date, coords, params, s.tz);
  const pt = new PrayerTimes(coords, adhanDate(solarDay), params);
  const previousNight = new PrayerTimes(coords, adhanDate(addDays(solarDay, -1)), params);

  const day: PrayerDay = {
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
    ishraq: addMinutes(pt.sunrise, ISHRAQ_AFTER_SUNRISE_MIN),
    tahajjud: new SunnahTimes(previousNight).lastThirdOfTheNight,
  };
  return Object.values(day).every(isValid) ? day : null;
}

import { Coordinates, PrayerTimes } from 'adhan';
import {
  addDays,
  addMinutes,
  daysBetween,
  localDateOf,
  toIsoDate,
  type LocalDate,
} from './dates.js';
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

/** adhan's `roundedMinute()` (nearest minute, half up), which it does not export. */
function roundToMinute(d: Date): Date {
  const seconds = d.getUTCSeconds();
  return new Date(d.getTime() + (seconds >= 30 ? 60 - seconds : -seconds) * 1000);
}

const isValid = (d: Date) => !Number.isNaN(d.getTime());

/**
 * Prayer times for a run of local dates at one location. Each solar day is
 * computed once and reused: today's times are tomorrow's "previous night", and
 * the date-line probe is usually the answer itself. A feed asks for ~180 days,
 * so this is the difference between ~1 and ~5 adhan computations per day.
 */
export function createDayCalculator(s: LocatedSettings): (date: LocalDate) => PrayerDay | null {
  const coords = new Coordinates(s.lat, s.lng);
  const params = buildParams(s);
  const solar = new Map<string, PrayerTimes>();
  const solarTimes = (d: LocalDate) => {
    const key = toIsoDate(d);
    let pt = solar.get(key);
    if (!pt) solar.set(key, (pt = new PrayerTimes(coords, adhanDate(d), params)));
    return pt;
  };

  return (date) => {
    // adhan computes the solar day at the location's longitude, which near the
    // date line can be the neighbouring *local* date (Apia, UTC+13). Use the
    // solar day whose Dhuhr lands on the requested local date.
    const probe = solarTimes(date);
    const solarDay = addDays(date, -daysBetween(date, localDateOf(probe.dhuhr, s.tz)));
    const pt = solarTimes(solarDay);
    const previousNight = solarTimes(addDays(solarDay, -1));

    // adhan's SunnahTimes.lastThirdOfTheNight, without recomputing today's times.
    const night = pt.fajr.getTime() - previousNight.maghrib.getTime();
    const day: PrayerDay = {
      fajr: pt.fajr,
      sunrise: pt.sunrise,
      dhuhr: pt.dhuhr,
      asr: pt.asr,
      maghrib: pt.maghrib,
      isha: pt.isha,
      ishraq: addMinutes(pt.sunrise, ISHRAQ_AFTER_SUNRISE_MIN),
      tahajjud: roundToMinute(new Date(previousNight.maghrib.getTime() + (night * 2) / 3)),
    };
    // Returns null only if adhan cannot produce valid times, so one bad day never breaks a feed.
    return Object.values(day).every(isValid) ? day : null;
  };
}

/** Prayer times for one local calendar date at the location. */
export function computeDay(date: LocalDate, s: LocatedSettings): PrayerDay | null {
  return createDayCalculator(s)(date);
}

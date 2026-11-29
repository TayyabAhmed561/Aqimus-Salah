import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import {
  HIGH_LATITUDE,
  addDays,
  buildParams,
  computeDay,
  localDateOf,
  parseIsoDate,
  dateEquals,
  type PrayerDay,
} from '../src/index.js';
import { CITIES, city, localHHMM, minutesOfDay, settingsFor } from './fixtures.js';

const ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
const YEAR_START = parseIsoDate('2027-01-01');

function valid(day: PrayerDay | null): asserts day is PrayerDay {
  expect(day).not.toBeNull();
}

describe('every day of 2027, every edge-case city', () => {
  for (const c of CITIES) {
    it(`${c.key}: valid, ordered, on the right local date; Hanafi Asr later`, () => {
      const std = settingsFor(c);
      const han = settingsFor(c, 'asr=han');
      const highLat = Math.abs(c.lat) > HIGH_LATITUDE;
      for (let i = 0; i < 365; i++) {
        const date = addDays(YEAR_START, i);
        const a = computeDay(date, std);
        const b = computeDay(date, han);
        valid(a);
        valid(b);
        for (const k of [...ORDER, 'ishraq', 'tahajjud'] as const) {
          expect(Number.isNaN(a[k].getTime()), `${c.key} ${k} ${i}`).toBe(false);
        }
        for (let j = 1; j < ORDER.length; j++) {
          expect(a[ORDER[j]!].getTime(), `${c.key} day ${i} ${ORDER[j]}`).toBeGreaterThan(
            a[ORDER[j - 1]!].getTime(),
          );
        }
        expect(a.tahajjud.getTime()).toBeLessThan(a.fajr.getTime());
        expect(b.asr.getTime()).toBeGreaterThan(a.asr.getTime());
        // Fajr to Asr always sit on the requested local date. At high latitudes in summer,
        // Maghrib and Isha can legitimately fall after midnight.
        const mustMatch = highLat ? ORDER.slice(0, 4) : ORDER;
        for (const k of mustMatch) {
          expect(dateEquals(localDateOf(a[k], c.tz), date), `${c.key} ${k} day ${i}`).toBe(true);
        }
      }
    });
  }
});

describe('DST changes', () => {
  const cases: [string, string][] = [
    ['toronto', '2027-03-14'],
    ['toronto', '2027-11-07'],
    ['london', '2027-03-28'],
    ['london', '2027-10-31'],
    ['sydney', '2027-04-04'],
    ['sydney', '2027-10-03'],
  ];
  for (const [key, iso] of cases) {
    it(`${key} ${iso}: local clock jumps ~1h, the solar instant does not`, () => {
      const c = city(key);
      const s = settingsFor(c);
      const date = parseIsoDate(iso);
      const before = addDays(date, -1);
      const offset = (d: typeof date) =>
        DateTime.fromObject({ ...d, hour: 12 }, { zone: c.tz }).offset;
      const shift = offset(date) - offset(before);
      expect(Math.abs(shift)).toBe(60); // confirms the date really is a DST change

      const a = computeDay(before, s)!;
      const b = computeDay(date, s)!;
      const utcDrift = (b.dhuhr.getTime() - a.dhuhr.getTime()) / 60_000 - 1440;
      expect(Math.abs(utcDrift)).toBeLessThanOrEqual(1);
      const localJump = minutesOfDay(b.dhuhr, c.tz) - minutesOfDay(a.dhuhr, c.tz);
      expect(Math.abs(localJump - shift)).toBeLessThanOrEqual(1);
    });
  }
});

describe('high latitudes', () => {
  for (const key of ['london', 'edinburgh', 'oslo', 'reykjavik', 'edmonton']) {
    it(`${key}: high-latitude rule applies and summer Fajr/Isha exist`, () => {
      const s = settingsFor(city(key));
      if (Math.abs(s.lat) > HIGH_LATITUDE) {
        expect(buildParams(s).highLatitudeRule).toBe('seventhofthenight');
      }
      const day = computeDay(parseIsoDate('2027-06-21'), s)!;
      expect(day.fajr.getTime()).toBeLessThan(day.sunrise.getTime());
      expect(day.isha.getTime()).toBeGreaterThan(day.maghrib.getTime());
    });
  }

  it('southern latitudes > 48° also get the recommended rule', () => {
    const s = settingsFor({
      key: 'ushuaia',
      lat: -54.8,
      lng: -68.3,
      tz: 'America/Argentina/Ushuaia',
      cc: 'AR',
      loc: 'Ushuaia',
    });
    expect(buildParams(s).highLatitudeRule).toBe('seventhofthenight');
  });

  it('inside the Arctic circle times still resolve (Tromsø, midsummer)', () => {
    const s = settingsFor({
      key: 'tromso',
      lat: 69.65,
      lng: 18.96,
      tz: 'Europe/Oslo',
      cc: 'NO',
      loc: 'Tromsø',
    });
    const day = computeDay(parseIsoDate('2027-06-21'), s);
    expect(day).not.toBeNull();
  });
});

describe('methods', () => {
  it('auto picks the country default', () => {
    expect(buildParams(settingsFor(city('toronto'))).method).toBe('NorthAmerica');
    expect(buildParams(settingsFor(city('london'))).method).toBe('MoonsightingCommittee');
    expect(buildParams(settingsFor(city('riyadh'))).method).toBe('UmmAlQura');
    expect(buildParams(settingsFor(city('nairobi'))).method).toBe('MuslimWorldLeague');
  });

  it('Isha "later" raises the angle or uses shafaq abyad', () => {
    expect(buildParams(settingsFor(city('toronto'), 'isha=late')).ishaAngle).toBe(18);
    expect(buildParams(settingsFor(city('london'), 'isha=late')).shafaq).toBe('abyad');
    const t = settingsFor(city('toronto'));
    const late = settingsFor(city('toronto'), 'isha=late');
    const d = parseIsoDate('2027-03-01');
    expect(computeDay(d, late)!.isha.getTime()).toBeGreaterThan(computeDay(d, t)!.isha.getTime());
  });

  it('Jaʿfarī uses a Maghrib angle (Maghrib after sunset)', () => {
    const s = settingsFor(city('tehran'), 'm=jafari');
    const p = buildParams(s);
    expect([p.fajrAngle, p.ishaAngle, p.maghribAngle]).toEqual([16, 14, 4]);
    const std = settingsFor(city('tehran'), 'm=mwl');
    const d = parseIsoDate('2027-03-01');
    expect(computeDay(d, s)!.maghrib.getTime()).toBeGreaterThan(
      computeDay(d, std)!.maghrib.getTime(),
    );
  });

  it('per-prayer adjustments shift times', () => {
    const d = parseIsoDate('2027-03-01');
    const a = computeDay(d, settingsFor(city('toronto')))!;
    const b = computeDay(d, settingsFor(city('toronto'), 'adj=0,0,2,0,3,0'))!;
    expect((b.dhuhr.getTime() - a.dhuhr.getTime()) / 60_000).toBe(2);
    expect((b.maghrib.getTime() - a.maghrib.getTime()) / 60_000).toBe(3);
  });
});

/**
 * Reference values from the AlAdhan API (an independent implementation),
 * retrieved 2026-11-29. Tolerance ±2 minutes.
 */
describe('spot check against a published timetable', () => {
  const ref: { key: string; extra: string; date: string; times: string[] }[] = [
    {
      key: 'toronto',
      extra: '',
      date: '2027-03-14',
      times: ['06:13', '07:32', '13:27', '16:44', '19:22', '20:41'],
    },
    {
      key: 'toronto',
      extra: 'asr=han',
      date: '2027-03-14',
      times: ['06:13', '07:32', '13:27', '17:34', '19:22', '20:41'],
    },
    {
      key: 'toronto',
      extra: '',
      date: '2027-06-21',
      times: ['03:45', '05:36', '13:19', '17:26', '21:03', '22:53'],
    },
    {
      key: 'riyadh',
      extra: '',
      date: '2027-06-21',
      times: ['03:33', '05:05', '11:55', '15:16', '18:45', '20:15'],
    },
  ];
  const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
  for (const r of ref) {
    it(`${r.key} ${r.extra || 'std'} ${r.date}`, () => {
      const c = city(r.key);
      const day = computeDay(parseIsoDate(r.date), settingsFor(c, r.extra))!;
      ORDER.forEach((k, i) => {
        const got = toMin(localHHMM(day[k], c.tz));
        expect(Math.abs(got - toMin(r.times[i]!)), `${k}`).toBeLessThanOrEqual(2);
      });
    });
  }
});

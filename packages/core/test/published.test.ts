/**
 * Computed times against timetables published by mosques and official bodies
 * (read December 2026). Each row records the source and the tolerance it
 * actually met, so a change that drifts away from a real timetable fails here.
 * Summer rows above 48° are not here on purpose: see PLAN.md §5.3 (high latitudes).
 */
import { describe, expect, it } from 'vitest';
import { computeDay, decode, parseIsoDate, resolveMethod, suggestedAsr } from '../src/index.js';
import type { LocatedSettings } from '../src/index.js';

type Prayer = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
const ORDER: Prayer[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

interface Reference {
  source: string;
  query: string;
  date: string;
  /** Published begin times, HH:MM local, in ORDER. */
  times: string;
  /** Largest allowed difference in minutes, per prayer. */
  within: Partial<Record<Prayer, number>> & { default: number };
}

const REFERENCES: Reference[] = [
  {
    source: 'Diyanet, Giessen (namazvakitleri.diyanet.gov.tr)',
    query: 'lat=50.58&lng=8.68&tz=Europe/Berlin&cc=DE',
    date: '2026-12-04',
    times: '06:09 08:01 12:20 14:09 16:30 18:09',
    within: { default: 1, isha: 7 }, // Diyanet's Isha runs 6–7 min earlier than 17°
  },
  {
    source: 'Diyanet, Giessen',
    query: 'lat=50.58&lng=8.68&tz=Europe/Berlin&cc=DE',
    date: '2026-03-01',
    times: '05:21 07:03 12:43 15:34 18:12 19:41',
    within: { default: 2, isha: 8 },
  },
  {
    source: 'London Unified Prayer Timetable (East London Mosque)',
    query: 'lat=51.52&lng=-0.07&tz=Europe/London&cc=GB',
    date: '2026-06-21',
    times: '02:40 04:40 13:07 17:25 21:25 22:43',
    within: { default: 3 },
  },
  {
    source: 'London Unified Prayer Timetable (East London Mosque)',
    query: 'lat=51.52&lng=-0.07&tz=Europe/London&cc=GB',
    date: '2026-12-21',
    times: '06:21 08:01 12:04 13:38 15:57 17:34',
    within: { default: 3 },
  },
  {
    source: 'London Unified Prayer Timetable (East London Mosque)',
    query: 'lat=51.52&lng=-0.07&tz=Europe/London&cc=GB',
    date: '2026-03-01',
    times: '05:06 06:43 12:18 15:04 17:44 19:10',
    within: { default: 4, isha: 8 },
  },
  {
    source: 'Grande Mosquée de Paris, December 2026 timetable',
    query: 'lat=48.86&lng=2.35&tz=Europe/Paris&cc=FR',
    date: '2026-12-04',
    times: '06:47 08:26 12:46 14:36 16:58 18:25',
    within: { default: 6 }, // the mosque adds ~5 min to Dhuhr and ~3 to Maghrib
  },
  {
    source: 'ADAMS Center, Sterling VA (masjidbox.com/prayer-times/adams)',
    query: 'lat=39.01&lng=-77.40&tz=America/New_York&cc=US',
    date: '2026-12-04',
    times: '05:51 07:10 12:02 14:30 16:49 18:08',
    within: { default: 2 },
  },
  {
    source: 'JAKIM e-Solat, Kuala Lumpur (WLY01)',
    query: 'lat=3.14&lng=101.69&tz=Asia/Kuala_Lumpur&cc=MY',
    date: '2026-12-04',
    times: '05:53 07:04 13:06 16:29 19:03 20:18',
    within: { default: 2 },
  },
];

const minutesOf = (d: Date, tz: string) => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: tz,
  })
    .format(d)
    .split(':')
    .map(Number);
  return h! * 60 + m!;
};

describe('published timetables', () => {
  for (const ref of REFERENCES) {
    it(`${ref.source}, ${ref.date}`, () => {
      const s = decode(ref.query) as LocatedSettings;
      const day = computeDay(parseIsoDate(ref.date), s)!;
      const published = ref.times.split(' ').map((t) => {
        const [h, m] = t.split(':').map(Number);
        return h! * 60 + m!;
      });
      ORDER.forEach((prayer, i) => {
        const diff = Math.abs(minutesOf(day[prayer], s.tz) - published[i]!);
        expect(diff, prayer).toBeLessThanOrEqual(ref.within[prayer] ?? ref.within.default);
      });
    });
  }
});

describe('country defaults', () => {
  it('follow the bodies most mosques there use', () => {
    expect(resolveMethod('auto', 'FR')).toBe('france15');
    expect(resolveMethod('auto', 'DE')).toBe('turkey');
    expect(resolveMethod('auto', 'MY')).toBe('jakim');
    expect(resolveMethod('auto', 'GB')).toBe('moonsighting');
    expect(resolveMethod('auto', 'US')).toBe('isna');
  });

  it('suggest Hanafi Asr where most people follow the Hanafi madhab', () => {
    for (const cc of ['PK', 'IN', 'BD', 'AF']) expect(suggestedAsr(cc)).toBe('han');
    for (const cc of ['TR', 'GB', 'MY', '']) expect(suggestedAsr(cc)).toBe('std');
  });
});

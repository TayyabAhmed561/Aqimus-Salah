import ical from 'node-ical';
import { describe, expect, it } from 'vitest';
import { buildFeed, buildPreview, decode, toIsoDate } from '../src/index.js';
import { SITE, city, cityQuery, settingsFor } from './fixtures.js';

const NOW = new Date('2027-04-06T15:00:00Z');

describe('buildFeed', () => {
  it('subscription feed covers today − 2 … today + 180', () => {
    const r = buildFeed({
      settings: decode(cityQuery(city('toronto'))),
      now: NOW,
      kind: 'feed',
      site: SITE,
    });
    expect(r.events[0]!.type).toBe('fajr');
    const dates = [...new Set(r.events.map((e) => toIsoDate(e.date)))];
    expect(dates[0]).toBe('2027-04-04');
    expect(dates.at(-1)).toBe('2027-10-03');
    expect(dates).toHaveLength(183);
    expect(r.ics).toContain('X-WR-CALNAME:Salah · Meeting with your Rabb (Toronto\\, ON)');
  });

  it('download covers today … +365 days', () => {
    const r = buildFeed({
      settings: decode(cityQuery(city('toronto'))),
      now: NOW,
      kind: 'download',
      site: SITE,
    });
    const dates = [...new Set(r.events.map((e) => toIsoDate(e.date)))];
    expect(dates[0]).toBe('2027-04-06');
    expect(dates).toHaveLength(365);
  });

  it('"today" is the local date at the location, not the server date', () => {
    // 2027-04-06T12:30Z is already 00:30 on the 7th in Auckland (NZST, UTC+12).
    const r = buildFeed({
      settings: decode(cityQuery(city('auckland'))),
      now: new Date('2027-04-06T12:30:00Z'),
      kind: 'download',
      site: SITE,
    });
    expect(toIsoDate(r.events[0]!.date)).toBe('2027-04-07');
  });

  it('returns a small valid calendar for incomplete links', () => {
    for (const params of ['', 'lat=43&lng=-79', 'tz=Bogus/Zone&lat=1&lng=1', '%%%']) {
      const r = buildFeed({ settings: decode(params), now: NOW, kind: 'feed', site: SITE });
      expect(r.events.map((e) => e.type)).toEqual(['incomplete']);
      expect(r.events[0]!.description).toBe(
        'Your link is incomplete. Set it up again at https://example.org',
      );
      const parsed = Object.values(ical.sync.parseICS(r.ics)).filter((x) => x?.type === 'VEVENT');
      expect(parsed).toHaveLength(1);
    }
  });

  it('never throws on bad optional params', () => {
    const r = buildFeed({
      settings: decode(cityQuery(city('toronto'), 'm=???&rem=x&len=99&x=zzz&j=99:99&adj=,,,')),
      now: NOW,
      kind: 'feed',
      site: SITE,
    });
    expect(r.events.some((e) => e.type === 'incomplete')).toBe(false);
    expect(r.events.length).toBeGreaterThan(900);
  });
});

describe('buildPreview', () => {
  it("returns today's name, Hijri date, times and events at the location", () => {
    const s = settingsFor(city('toronto'));
    const p = buildPreview(s, new Date('2027-02-10T15:00:00Z'), SITE)!;
    expect(p.date).toBe('2027-02-10');
    expect(p.hijri).toEqual({ year: 1448, month: 9, day: 3, label: '3 Ramaḍān 1448' });
    expect(p.name).toEqual({
      number: 41,
      slug: 'al-jalil',
      arabic: 'الْجَلِيل',
      transliteration: 'Al-Jalīl',
      meaning: 'The Majestic',
    });
    expect(p.method).toEqual({ id: 'isna', label: 'ISNA (Islamic Society of North America)' });
    expect(p.times.fajr.getTime()).toBeLessThan(p.times.isha.getTime());
    expect(p.events.map((e) => e.type)).toEqual([
      'suhoor',
      'fajr',
      'dhuhr',
      'asr',
      'maghrib',
      'isha',
    ]);
  });
});

import ical from 'node-ical';
import { describe, expect, it } from 'vitest';
import { buildFeed, isLocated, toIsoDate } from '../src/index.js';
import { SITE, city, cityQuery } from './fixtures.js';

const NOW = new Date('2027-04-06T15:00:00Z');

describe('buildFeed', () => {
  it('subscription feed covers today − 2 … today + 180', () => {
    const r = buildFeed({ params: cityQuery(city('toronto')), now: NOW, kind: 'feed', site: SITE });
    expect(isLocated(r.settings)).toBe(true);
    const dates = [...new Set(r.events.map((e) => toIsoDate(e.date)))];
    expect(dates[0]).toBe('2027-04-04');
    expect(dates.at(-1)).toBe('2027-10-03');
    expect(dates).toHaveLength(183);
    expect(r.ics).toContain('X-WR-CALNAME:Salah · Meeting with your Rabb (Toronto\\, ON)');
  });

  it('download covers today … +365 days', () => {
    const r = buildFeed({
      params: cityQuery(city('toronto')),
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
      params: cityQuery(city('auckland')),
      now: new Date('2027-04-06T12:30:00Z'),
      kind: 'download',
      site: SITE,
    });
    expect(toIsoDate(r.events[0]!.date)).toBe('2027-04-07');
  });

  it('returns a small valid calendar for incomplete links', () => {
    for (const params of ['', 'lat=43&lng=-79', 'tz=Bogus/Zone&lat=1&lng=1', '%%%']) {
      const r = buildFeed({ params, now: NOW, kind: 'feed', site: SITE });
      expect(isLocated(r.settings)).toBe(false);
      expect(r.events).toHaveLength(1);
      expect(r.events[0]!.description).toBe(
        'Your link is incomplete. Set it up again at https://example.org',
      );
      const parsed = Object.values(ical.sync.parseICS(r.ics)).filter((x) => x?.type === 'VEVENT');
      expect(parsed).toHaveLength(1);
    }
  });

  it('never throws on bad optional params', () => {
    const r = buildFeed({
      params: cityQuery(city('toronto'), 'm=???&rem=x&len=99&x=zzz&j=99:99&adj=,,,'),
      now: NOW,
      kind: 'feed',
      site: SITE,
    });
    expect(isLocated(r.settings)).toBe(true);
    expect(r.events.length).toBeGreaterThan(900);
  });
});

import { describe, expect, it } from 'vitest';
import { calendarLinks, calendarName, decode, unpinChoices } from '../src/index.js';
import { SITE, city, settingsFor } from './fixtures.js';

describe('calendarLinks', () => {
  const s = settingsFor(city('toronto'), 'asr=han');
  const links = calendarLinks(s, SITE);
  // The format subscribers' links are frozen in: change it only with a new `v`.
  const query =
    'v=1&lat=43.65&lng=-79.38&tz=America/Toronto&loc=Toronto,+ON&cc=CA' +
    '&m=isna&asr=han&isha=std&hlr=mid&adj=0,0,0,0,0,0';

  it('builds the feed, webcal and download URLs from the pinned settings', () => {
    expect(links.feed).toBe(`${SITE.feedUrl}/feed.ics?${query}`);
    expect(links.webcal).toBe(`${SITE.feedUrl.replace('https:', 'webcal:')}/feed.ics?${query}`);
    expect(links.download).toBe(`${SITE.feedUrl}/download.ics?${query}`);
  });

  it('Google subscribes to the webcal URL through cid', () => {
    const url = new URL(links.google);
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('cid')).toBe(links.webcal);
  });

  it('Outlook gets a single reminder and the calendar name', () => {
    for (const [link, host] of [
      [links.outlook, 'outlook.live.com'],
      [links.office365, 'outlook.office.com'],
    ] as const) {
      const url = new URL(link);
      expect(url.host).toBe(host);
      const feed = new URL(url.searchParams.get('url')!);
      expect(decode(feed.searchParams).reminders).toEqual([30]);
      expect(url.searchParams.get('name')).toBe(calendarName(s));
    }
  });

  it('marks travel feeds in the calendar name', () => {
    expect(calendarName(s)).toBe('Salah · Meeting with your Rabb (Toronto, ON)');
    expect(calendarName({ ...s, travel: true })).toBe(
      'Salah · Meeting with your Rabb (Toronto, ON · Travel)',
    );
    expect(calendarLinks({ ...s, travel: true }, SITE).feed).toContain('&tr=1');
  });

  it('pins automatic choices, so a later change of default cannot move a calendar', () => {
    const oslo = decode(new URL(calendarLinks(settingsFor(city('oslo')), SITE).feed).search);
    expect(oslo.method).toBe('mwl');
    expect(oslo.hlr).toBe('sev');
    const own = settingsFor(city('toronto'), 'm=karachi&hlr=ang');
    const pinned = decode(new URL(calendarLinks(own, SITE).feed).search);
    expect([pinned.method, pinned.hlr]).toEqual(['karachi', 'ang']);
  });

  it('unpinning for the settings screen restores "automatic" only where it matches', () => {
    const fromLink = (q: string) =>
      unpinChoices(decode(`lat=59.91&lng=10.75&tz=Europe/Oslo&cc=NO&${q}`));
    expect(fromLink('m=mwl&hlr=sev')).toMatchObject({ method: 'auto', hlr: 'auto' });
    // An old default or the user's own choice stays as it is.
    expect(fromLink('m=isna&hlr=mid')).toMatchObject({ method: 'isna', hlr: 'mid' });
  });
});

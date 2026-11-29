import { describe, expect, it } from 'vitest';
import { calendarLinks, calendarName, decode } from '../src/index.js';
import { SITE, city, settingsFor } from './fixtures.js';

describe('calendarLinks', () => {
  const s = settingsFor(city('toronto'), 'asr=han');
  const links = calendarLinks(s, SITE);
  const query = 'lat=43.65&lng=-79.38&tz=America/Toronto&loc=Toronto,+ON&cc=CA&asr=han';

  it('builds the feed, webcal and download URLs from the encoded settings', () => {
    expect(links.feed).toBe(`https://feed.example.org/feed.ics?${query}`);
    expect(links.webcal).toBe(`webcal://feed.example.org/feed.ics?${query}`);
    expect(links.download).toBe(`https://feed.example.org/download.ics?${query}`);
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
});

import { calendarName } from './feed.js';
import { pinChoices } from './methods.js';
import { encode, type LocatedSettings } from './settings.js';
import type { SiteInfo } from './site.js';

/** Every way to get a feed into a calendar app (PLAN.md §9.3). */
export interface CalendarLinks {
  /** https:// subscription URL, for "Copy link" and any other app. */
  feed: string;
  /** One tap on Apple devices; also the form Google's `cid` expects. */
  webcal: string;
  google: string;
  outlook: string;
  office365: string;
  download: string;
}

/**
 * Every link carries pinned settings (`pinChoices()`): once subscribed, a
 * calendar's times depend only on its link.
 * Outlook keeps one reminder per event, so its feed carries only the first
 * (largest) of the user's reminders. The settings screen says so.
 * TODO(VERIFY): each URL format against the live apps (deferred manual testing).
 */
export function calendarLinks(settings: LocatedSettings, site: SiteInfo): CalendarLinks {
  const s = pinChoices(settings);
  const feedFor = (settings: LocatedSettings) => `${site.feedUrl}/feed.ics?${encode(settings)}`;
  const feed = feedFor(s);
  const webcal = feed.replace(/^https?:/, 'webcal:');
  const addFromWeb = (host: string) =>
    `https://${host}/calendar/0/addfromweb?url=${encodeURIComponent(
      feedFor({ ...s, reminders: s.reminders.slice(0, 1) }),
    )}&name=${encodeURIComponent(calendarName(s))}`;
  return {
    feed,
    webcal,
    google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`,
    outlook: addFromWeb('outlook.live.com'),
    office365: addFromWeb('outlook.office.com'),
    download: `${site.feedUrl}/download.ics?${encode(s)}`,
  };
}

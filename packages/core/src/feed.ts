import { addDays, fromUtcMs, localDateOf, type LocalDate } from './dates.js';
import { buildEvents, incompleteEvent, type CalEvent } from './events.js';
import { serialize } from './ics.js';
import { METHODS, resolveMethod } from './methods.js';
import { isLocated, type LocatedSettings, type Settings } from './settings.js';
import type { SiteInfo } from './site.js';
import { locationLabel } from './text.js';

export type FeedKind = 'feed' | 'download';

export interface FeedRequest {
  /** Already decoded (`decode()` never fails), so callers can reuse it, e.g. for a cache key. */
  settings: Settings;
  now: Date;
  kind: FeedKind;
  site: SiteInfo;
}

export interface FeedResult {
  ics: string;
  events: CalEvent[];
}

export const CALENDAR_BASE_NAME = 'Salah · Meeting with your Rabb';

export function calendarName(s: LocatedSettings): string {
  return `${CALENDAR_BASE_NAME} (${locationLabel(s)}${s.travel ? ' · Travel' : ''})`;
}

/**
 * The date a feed is built for: today at the location, not on the server. A
 * link with no usable location falls back to the UTC date.
 */
export function feedDate(s: Settings, now: Date): LocalDate {
  return isLocated(s) ? localDateOf(now, s.tz) : fromUtcMs(now.getTime());
}

/** Subscription: today − behind … today + ahead. Download: a fixed snapshot from today. */
export function feedWindow(kind: FeedKind, today: LocalDate, site: SiteInfo) {
  return kind === 'feed'
    ? {
        start: addDays(today, -site.feedDaysBehind),
        days: site.feedDaysBehind + site.feedDaysAhead + 1,
      }
    : { start: today, days: site.downloadDays };
}

interface CalendarContent {
  events: CalEvent[];
  name: string;
  description: string;
}

function locatedCalendar(s: LocatedSettings, req: FeedRequest): CalendarContent {
  const window = feedWindow(req.kind, feedDate(s, req.now), req.site);
  const method = METHODS[resolveMethod(s.method, s.cc)].label;
  return {
    events: buildEvents({ ...window, settings: s, site: req.site }),
    name: calendarName(s),
    description:
      `The five daily prayers as meetings, each day titled with one of the 99 Names of Allah. ` +
      `Times for ${locationLabel(s)} (${method}). ${req.site.siteUrl}`,
  };
}

function incompleteCalendar(req: FeedRequest): CalendarContent {
  return {
    events: [incompleteEvent(feedDate(req.settings, req.now), req.site)],
    name: CALENDAR_BASE_NAME,
    description: `Set up your prayer calendar at ${req.site.siteUrl}`,
  };
}

/** settings → events → ICS. A link with no location still yields a small, valid calendar. */
export function buildFeed(req: FeedRequest): FeedResult {
  const { events, name, description } = isLocated(req.settings)
    ? locatedCalendar(req.settings, req)
    : incompleteCalendar(req);
  const ics = serialize(events, {
    name,
    description,
    prodId: `-//${req.site.siteName}//Prayer Feed 1.0//EN`,
    now: req.now,
  });
  return { ics, events };
}

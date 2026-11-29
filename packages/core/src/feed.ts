import { addDays, fromUtcMs, localDateOf, type LocalDate } from './dates.js';
import { buildEvents, incompleteEvent, type CalEvent } from './events.js';
import { serialize } from './ics.js';
import { METHODS, resolveMethod } from './methods.js';
import { decode, isLocated, type LocatedSettings, type Settings } from './settings.js';
import type { SiteInfo } from './site.js';
import { locationLabel } from './text.js';

export type FeedKind = 'feed' | 'download';

export interface FeedRequest {
  params: URLSearchParams | string;
  now: Date;
  kind: FeedKind;
  site: SiteInfo;
}

export interface FeedResult {
  ics: string;
  events: CalEvent[];
  settings: Settings;
}

export const CALENDAR_BASE_NAME = 'Salah · Meeting with your Rabb';

export function calendarName(s: LocatedSettings): string {
  return `${CALENDAR_BASE_NAME} (${locationLabel(s)})`;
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
  const today = localDateOf(req.now, s.tz); // the location's date, not the server's
  const method = METHODS[resolveMethod(s.method, s.cc)].label;
  return {
    events: buildEvents({ ...feedWindow(req.kind, today, req.site), settings: s, site: req.site }),
    name: calendarName(s),
    description:
      `The five daily prayers as meetings, each day titled with one of the 99 Names of Allah. ` +
      `Times for ${locationLabel(s)} (${method}). ${req.site.siteUrl}`,
  };
}

function incompleteCalendar(req: FeedRequest): CalendarContent {
  return {
    events: [incompleteEvent(fromUtcMs(req.now.getTime()), req.site)],
    name: CALENDAR_BASE_NAME,
    description: `Set up your prayer calendar at ${req.site.siteUrl}`,
  };
}

/** Full pipeline: params → settings → events → ICS. Never throws on bad params. */
export function buildFeed(req: FeedRequest): FeedResult {
  const settings = decode(req.params);
  const { events, name, description } = isLocated(settings)
    ? locatedCalendar(settings, req)
    : incompleteCalendar(req);
  const ics = serialize(events, {
    name,
    description,
    prodId: `-//${req.site.siteName}//Prayer Feed 1.0//EN`,
    now: req.now,
  });
  return { ics, events, settings };
}

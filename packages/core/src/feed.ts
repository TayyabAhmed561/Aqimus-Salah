import { NAMES, type NameEntry } from './content.js';
import { addDays, fromUtcMs, todayIn } from './dates.js';
import { buildEvents, incompleteEvent, type CalEvent } from './events.js';
import { serialize } from './ics.js';
import { METHOD_LABELS, resolveMethod } from './methods.js';
import { decode, type Settings } from './settings.js';
import type { SiteInfo } from './site.js';
import { locationLabel } from './text.js';
import { isLocated } from './times.js';

export type FeedKind = 'feed' | 'download';

export interface FeedRequest {
  params: URLSearchParams | string;
  now: Date;
  kind: FeedKind;
  site: SiteInfo;
  names?: NameEntry[];
}

export interface FeedResult {
  ics: string;
  events: CalEvent[];
  settings: Settings;
  complete: boolean;
}

export const CALENDAR_BASE_NAME = 'Salah · Meeting with your Rabb';

export function calendarName(s: Settings): string {
  return `${CALENDAR_BASE_NAME} (${locationLabel(s)})`;
}

/** Full pipeline: params → settings → events → ICS. Never throws on bad params. */
export function buildFeed(req: FeedRequest): FeedResult {
  const { settings, complete } = decode(req.params);
  const prodId = `-//${req.site.siteName}//Prayer Feed 1.0//EN`;

  if (!complete || !isLocated(settings)) {
    const today = fromUtcMs(req.now.getTime());
    const events = [incompleteEvent(today, req.site)];
    const ics = serialize(events, {
      name: CALENDAR_BASE_NAME,
      description: `Set up your prayer calendar at ${req.site.siteUrl}`,
      prodId,
      now: req.now,
    });
    return { ics, events, settings, complete: false };
  }

  const today = todayIn(settings.tz, req.now);
  const start = req.kind === 'feed' ? addDays(today, -req.site.feedDaysBehind) : today;
  const days =
    req.kind === 'feed'
      ? req.site.feedDaysBehind + req.site.feedDaysAhead + 1
      : req.site.downloadDays;

  const events = buildEvents({
    start,
    days,
    settings,
    site: req.site,
    names: req.names ?? NAMES,
  });
  const method = METHOD_LABELS[resolveMethod(settings.method, settings.cc)];
  const ics = serialize(events, {
    name: calendarName(settings),
    description:
      `The five daily prayers as meetings, each day titled with one of the 99 Names of Allah. ` +
      `Times for ${locationLabel(settings)} (${method}). ${req.site.siteUrl}`,
    prodId,
    now: req.now,
  });
  return { ics, events, settings, complete: true };
}

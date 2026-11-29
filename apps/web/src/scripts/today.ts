import { NAMES, localDateOf, nameForDate, type NameEntry } from '@aqimus/core';
import { SITE } from '../site';

/** Today's name in the visitor's own timezone: the same name everyone sees on this date. */
export function todaysName(now = new Date()): NameEntry {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return nameForDate(localDateOf(now, tz), NAMES, SITE.anchorDate);
}

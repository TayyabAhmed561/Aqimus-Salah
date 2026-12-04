import { daysBetween, parseIsoDate, type LocalDate } from './dates.js';
import type { NameEntry } from './content.js';

/**
 * 0-based index into the names for a local date. Day 0 = anchor date (launch).
 * Every date before launch is Name 1, so the preview and the feed both open
 * with Ar-Raḥmān rather than a name counted backwards from launch.
 */
export function nameIndexForDate(date: LocalDate, anchorIso: string, count = 99): number {
  return Math.max(0, daysBetween(parseIsoDate(anchorIso), date)) % count;
}

/** The name for a local date. All prayers on the same local date share it. */
export function nameForDate(date: LocalDate, names: NameEntry[], anchorIso: string): NameEntry {
  const entry = names[nameIndexForDate(date, anchorIso, names.length)];
  if (!entry) throw new Error('names list is empty');
  return entry;
}

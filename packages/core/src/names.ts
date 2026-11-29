import { daysBetween, parseIsoDate, type LocalDate } from './dates.js';
import type { NameEntry } from './content.js';

/** 0-based index into the 99 names for a local date. Day 0 = anchor date. */
export function nameIndexForDate(date: LocalDate, anchorIso: string, count = 99): number {
  const days = daysBetween(parseIsoDate(anchorIso), date);
  return ((days % count) + count) % count;
}

/** The name for a local date. All prayers on the same local date share it. */
export function nameForDate(date: LocalDate, names: NameEntry[], anchorIso: string): NameEntry {
  const entry = names[nameIndexForDate(date, anchorIso, names.length)];
  if (!entry) throw new Error('names list is empty');
  return entry;
}

export function isReviewed(n: NameEntry): boolean {
  return n.reviewStatus === 'reviewed';
}

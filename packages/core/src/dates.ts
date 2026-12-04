import { DateTime } from 'luxon';

/** A calendar date with no time or zone attached. month is 1–12. */
export interface LocalDate {
  year: number;
  month: number;
  day: number;
}

const DAY_MS = 86_400_000;

function utcMidnight(d: LocalDate): number {
  return Date.UTC(d.year, d.month - 1, d.day);
}

export function fromUtcMs(ms: number): LocalDate {
  const dt = new Date(ms);
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
}

export function addDays(d: LocalDate, n: number): LocalDate {
  return fromUtcMs(utcMidnight(d) + n * DAY_MS);
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: LocalDate, b: LocalDate): number {
  return Math.round((utcMidnight(b) - utcMidnight(a)) / DAY_MS);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function weekday(d: LocalDate): number {
  const w = new Date(utcMidnight(d)).getUTCDay();
  return w === 0 ? 7 : w;
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

export function toIsoDate(d: LocalDate): string {
  return `${pad(d.year, 4)}-${pad(d.month)}-${pad(d.day)}`;
}

export function parseIsoDate(s: string): LocalDate {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) throw new Error(`Invalid ISO date: ${s}`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

/** The local calendar date of an instant in an IANA zone. */
export function localDateOf(instant: Date, tz: string): LocalDate {
  const dt = DateTime.fromJSDate(instant, { zone: tz });
  return { year: dt.year, month: dt.month, day: dt.day };
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * 60_000);
}

/** A wall-clock time with no date or zone attached. */
export interface ClockTime {
  hour: number;
  minute: number;
}

/** Build an instant from a wall-clock time on a local date in a zone. */
export function instantAt(d: LocalDate, time: ClockTime, tz: string): Date {
  return DateTime.fromObject({ ...d, ...time }, { zone: tz }).toJSDate();
}

/** True if the zone observes DST at that instant. */
export function isInDst(instant: Date, tz: string): boolean {
  return DateTime.fromJSDate(instant, { zone: tz }).isInDST;
}

/** True if the zone changes its clocks in the year of `now` (in DST in January or July). */
export function observesDst(tz: string, now: Date): boolean {
  const { year } = DateTime.fromJSDate(now, { zone: tz });
  return [1, 7].some((month) => DateTime.fromObject({ year, month }, { zone: tz }).isInDST);
}

export function dateEquals(a: LocalDate, b: LocalDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

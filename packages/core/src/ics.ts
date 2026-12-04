import { addDays, type LocalDate } from './dates.js';
import type { CalEvent } from './events.js';

export interface CalendarMeta {
  name: string;
  description: string;
  prodId: string;
  /** Used for DTSTAMP. Passed in; never read from the clock here. */
  now: Date;
  refreshHours?: number;
}

const CRLF = '\r\n';
const MAX_OCTETS = 75;
// eslint-disable-next-line no-control-regex
const ASCII = /^[\u0000-\u007f]*$/;

/** UTF-8 length of one code point. Arithmetic, not TextEncoder: this runs per character of a ~1 MB feed. */
function utf8Bytes(codePoint: number): number {
  return codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;
}

/** Escape a TEXT value (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/**
 * Fold a content line at 75 octets (RFC 5545 §3.1). Never splits a UTF-8
 * multi-byte sequence. Continuation lines start with a single space, which
 * counts toward their 75 octets.
 */
export function foldLine(line: string): string {
  // Each UTF-16 unit is at most 3 UTF-8 bytes (a surrogate pair is 4 bytes for 2 units).
  if (line.length * 3 <= MAX_OCTETS) return line;
  if (line.length <= MAX_OCTETS && ASCII.test(line)) return line;
  const out: string[] = [];
  let start = 0;
  let bytes = 0;
  let i = 0;
  for (const ch of line) {
    const size = utf8Bytes(ch.codePointAt(0)!);
    if (bytes + size > MAX_OCTETS) {
      out.push(line.slice(start, i));
      start = i;
      bytes = 1; // the leading space of the continuation line
    }
    bytes += size;
    i += ch.length;
  }
  if (out.length === 0) return line;
  out.push(line.slice(start));
  return out.join(`${CRLF} `);
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

export function formatUtc(d: Date): string {
  return (
    `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

export function formatDate(d: LocalDate): string {
  return `${pad(d.year, 4)}${pad(d.month)}${pad(d.day)}`;
}

export function trigger(minutesBefore: number): string {
  return minutesBefore === 0 ? 'PT0M' : `-PT${minutesBefore}M`;
}

function eventLines(e: CalEvent, stamp: string): string[] {
  const lines = ['BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${stamp}`];
  if (e.time.kind === 'allDay') {
    lines.push(`DTSTART;VALUE=DATE:${formatDate(e.date)}`);
    lines.push(`DTEND;VALUE=DATE:${formatDate(addDays(e.date, 1))}`);
  } else {
    lines.push(`DTSTART:${formatUtc(e.time.start)}`, `DTEND:${formatUtc(e.time.end)}`);
  }
  lines.push(`SUMMARY:${escapeText(e.summary)}`);
  lines.push(`DESCRIPTION:${escapeText(e.description)}`);
  if (e.url) lines.push(`URL:${e.url}`);
  lines.push(`CLASS:${e.visibility}`);
  lines.push(`TRANSP:${e.busy ? 'OPAQUE' : 'TRANSPARENT'}`);
  for (const m of e.alarms) {
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(e.summary)}`,
      `TRIGGER:${trigger(m)}`,
      'END:VALARM',
    );
  }
  lines.push('END:VEVENT');
  return lines;
}

/** Serialize events to an RFC 5545 VCALENDAR string with CRLF line endings. */
export function serialize(events: CalEvent[], meta: CalendarMeta): string {
  const refresh = `PT${meta.refreshHours ?? 12}H`;
  const stamp = formatUtc(meta.now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${meta.prodId}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(meta.name)}`,
    `X-WR-CALDESC:${escapeText(meta.description)}`,
    `REFRESH-INTERVAL;VALUE=DURATION:${refresh}`,
    `X-PUBLISHED-TTL:${refresh}`,
  ];
  for (const e of events) lines.push(...eventLines(e, stamp));
  lines.push('END:VCALENDAR');
  // A day's events share most of their description, so fold each distinct line once.
  const folded = new Map<string, string>();
  const fold = (line: string) => {
    let out = folded.get(line);
    if (out === undefined) folded.set(line, (out = foldLine(line)));
    return out;
  };
  return lines.map(fold).join(CRLF) + CRLF;
}

import ical, { type VEvent } from 'node-ical';
import { describe, expect, it } from 'vitest';
import { buildEvents, escapeText, foldLine, parseIsoDate, serialize } from '../src/index.js';
import { SITE, city, settingsFor } from './fixtures.js';

const NOW = new Date('2027-01-05T12:00:00Z');
const encoder = new TextEncoder();
const unfold = (s: string) => s.replace(/\r\n /g, '');

function sample(extra = 'x=sitrfk', days = 30) {
  const events = buildEvents({
    start: parseIsoDate('2027-01-01'),
    days,
    settings: settingsFor(city('toronto'), extra),
    site: SITE,
  });
  const text = serialize(events, {
    name: 'Salah · Meeting with your Rabb (Toronto, ON)',
    description: 'test; with, specials\\ and\nnewline',
    prodId: '-//Aqimus Salah//Test//EN',
    now: NOW,
  });
  return { events, text };
}

describe('serialize', () => {
  it('uses CRLF everywhere and folds every line to ≤ 75 octets', () => {
    const { text } = sample();
    expect(text.endsWith('\r\n')).toBe(true);
    expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    for (const line of text.split('\r\n')) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    }
  });

  it('has the calendar headers', () => {
    const { text } = sample();
    const u = unfold(text);
    for (const h of [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Salah · Meeting with your Rabb (Toronto\\, ON)',
      'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
      'X-PUBLISHED-TTL:PT12H',
      'PRODID:-//Aqimus Salah//Test//EN',
    ]) {
      expect(u).toContain(`${h}\r\n`);
    }
    expect(u).toContain('X-WR-CALDESC:test\\; with\\, specials\\\\ and\\nnewline\r\n');
  });

  it('parses with node-ical: every event, time, alarm and property survives', () => {
    const { events, text } = sample();
    const parsed = ical.sync.parseICS(text);
    const vevents = Object.values(parsed).filter((x): x is VEvent => x?.type === 'VEVENT');
    expect(vevents).toHaveLength(events.length);
    for (const e of events) {
      const p = parsed[e.uid] as VEvent;
      expect(p, e.uid).toBeDefined();
      expect(p.summary).toBe(e.summary);
      expect(p.description).toBe(e.description);
      expect(p.class).toBe(e.visibility);
      expect(p.transparency).toBe(e.busy ? 'OPAQUE' : 'TRANSPARENT');
      if (e.time.kind === 'timed') {
        expect(new Date(p.start!).getTime()).toBe(e.time.start.getTime());
        expect(new Date(p.end!).getTime()).toBe(e.time.end.getTime());
      } else {
        expect(p.datetype).toBe('date');
      }
      const alarms = (p as unknown as { alarms?: { trigger: string }[] }).alarms ?? [];
      expect(alarms.map((a) => a.trigger)).toEqual(
        e.alarms.map((m) => (m === 0 ? 'PT0M' : `-PT${m}M`)),
      );
    }
  });

  it('writes UTC instants and DTSTAMP from the passed-in clock', () => {
    const { text } = sample('', 1);
    expect(text).toMatch(/DTSTART:2027010\dT\d{6}Z/);
    expect(text).toContain('DTSTAMP:20270105T120000Z');
  });

  it('is deterministic for the same input', () => {
    expect(sample().text).toBe(sample().text);
  });
});

describe('escapeText', () => {
  it('escapes backslash, semicolon, comma and newlines', () => {
    expect(escapeText('a\\b;c,d\ne\r\nf')).toBe('a\\\\b\\;c\\,d\\ne\\nf');
    const BS = String.fromCharCode(92); // guard against the backslash itself being mangled
    expect(escapeText(';')).toBe(`${BS};`);
    expect(escapeText(',')).toBe(`${BS},`);
  });

  it('special characters in a location label survive a parser round trip', () => {
    const events = buildEvents({
      start: parseIsoDate('2027-01-01'),
      days: 1,
      settings: settingsFor({ ...city('toronto'), loc: 'Toronto; ON, "Downtown" \\ east' }),
      site: SITE,
    });
    const text = serialize(events, { name: 'x;y', description: 'd', prodId: 'p', now: NOW });
    expect(unfold(text)).toContain('Times for Toronto\\; ON\\, "Downtown" \\\\ east');
    const parsed = ical.sync.parseICS(text);
    expect((parsed[events[0]!.uid] as VEvent).description).toBe(events[0]!.description);
  });
});

describe('foldLine', () => {
  it('never splits a multi-byte character and unfolds back to the original', () => {
    const line = 'DESCRIPTION:' + 'الرَّحْمَٰن · Ar-Raḥmān · '.repeat(12);
    const folded = foldLine(line);
    for (const part of folded.split('\r\n')) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(unfold(folded)).toBe(line);
    expect(folded).not.toContain('�');
  });

  it('leaves short lines alone', () => {
    expect(foldLine('SUMMARY:short')).toBe('SUMMARY:short');
  });
});

import { describe, expect, it } from 'vitest';
import { NAMES, addDays, buildEvents, nameForDate, parseIsoDate } from '../src/index.js';
import { SITE, city, settingsFor } from './fixtures.js';

const anchor = parseIsoDate(SITE.anchorDate);

describe('name rotation', () => {
  it('anchor date is Name 1, Ar-Raḥmān', () => {
    const n = nameForDate(anchor, NAMES, SITE.anchorDate);
    expect(n.number).toBe(1);
    expect(n.slug).toBe('ar-rahman');
  });

  it('+98 days is #99, +99 wraps to #1', () => {
    expect(nameForDate(addDays(anchor, 98), NAMES, SITE.anchorDate).number).toBe(99);
    expect(nameForDate(addDays(anchor, 99), NAMES, SITE.anchorDate).number).toBe(1);
    expect(nameForDate(addDays(anchor, 99 * 7 + 5), NAMES, SITE.anchorDate).number).toBe(6);
  });

  it('is Ar-Raḥmān on every day before launch, then rotates from launch day', () => {
    for (const offset of [-1, -2, -72, -99, -1000]) {
      expect(nameForDate(addDays(anchor, offset), NAMES, SITE.anchorDate).number).toBe(1);
    }
    expect(nameForDate(addDays(anchor, 1), NAMES, SITE.anchorDate).number).toBe(2);
  });

  it('a feed that spans launch day shows Name 1 up to launch, then Name 2', () => {
    const s = settingsFor(city('toronto'));
    const events = buildEvents({ start: addDays(anchor, -2), days: 4, settings: s, site: SITE });
    const dhuhrs = events.filter((e) => e.type === 'dhuhr' || e.type === 'jumuah');
    expect(dhuhrs.map((e) => e.url?.split('/').pop())).toEqual([
      'ar-rahman',
      'ar-rahman',
      'ar-rahman',
      'ar-rahim',
    ]);
  });

  it('all prayers on a date share one name, including across DST changes', () => {
    for (const [key, date] of [
      ['toronto', '2027-03-13'],
      ['london', '2027-10-30'],
      ['sydney', '2027-10-02'],
    ] as const) {
      const s = settingsFor(city(key), 'x=stirk');
      const events = buildEvents({ start: parseIsoDate(date), days: 3, settings: s, site: SITE });
      const byDate = new Map<string, Set<string>>();
      for (const e of events) {
        if (!e.url) continue;
        const k = `${e.date.year}-${e.date.month}-${e.date.day}`;
        if (!byDate.has(k)) byDate.set(k, new Set());
        byDate.get(k)!.add(e.url);
      }
      expect(byDate.size).toBe(3);
      const numbers = [...byDate.values()].map((set) => {
        expect(set.size).toBe(1);
        return [...set][0];
      });
      expect(new Set(numbers).size).toBe(3); // a new name each day
    }
  });
});

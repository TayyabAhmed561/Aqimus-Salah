import { describe, expect, it } from 'vitest';
import {
  CONTENT_LIMITS,
  NAMES,
  buildEvents,
  computeDay,
  descriptionFooter,
  meetingDescription,
  nextObligatory,
  parseIsoDate,
  weekday,
  type CalEvent,
  type NameEntry,
} from '../src/index.js';
import { SITE, city, durationMinutes, localHHMM, settingsFor, span } from './fixtures.js';

const d = parseIsoDate;

function build(key: string, extra: string, start: string, days = 1): CalEvent[] {
  return buildEvents({
    start: d(start),
    days,
    settings: settingsFor(city(key), extra),
    site: SITE,
  });
}
const types = (es: CalEvent[]) => es.map((e) => e.type);

describe('daily prayers', () => {
  it('five prayers on a normal day, in order, with default reminders and Busy/Private', () => {
    const es = build('toronto', '', '2027-01-07'); // day 7 → Name 7
    expect(types(es)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    for (const e of es) {
      expect(e.alarms).toEqual([30, 10]);
      expect(e.busy).toBe(true);
      expect(e.visibility).toBe('PRIVATE');
      expect(durationMinutes(e)).toBe(15);
    }
    expect(es[1]!.summary).toBe('Dhuhr · Meeting with Al-Muhaymin (The Overseer)');
  });

  it('respects length, reminders, visibility and busy settings', () => {
    const es = build('toronto', 'len=20&rem=0&vis=pub&busy=0', '2027-04-06');
    for (const e of es) {
      expect(e.alarms).toEqual([0]);
      expect(e.busy).toBe(false);
      expect(e.visibility).toBe('PUBLIC');
      expect(durationMinutes(e)).toBe(20);
    }
  });

  it('title styles', () => {
    const one = (ts: string) => build('toronto', `ts=${ts}`, '2027-01-01')[0]!.summary;
    expect(one('meaning')).toBe('Fajr · Meeting with Ar-Raḥmān (The Most Merciful)');
    expect(one('name')).toBe('Fajr · Meeting with Ar-Raḥmān');
    expect(one('arabic')).toBe('Fajr · Meeting with الرَّحْمَٰن (Ar-Raḥmān)');
  });
});

describe('Jumuʿah', () => {
  const friday = '2027-01-08';
  const summerFriday = '2027-07-02';

  it('replaces Dhuhr on Fridays, at Dhuhr time when no time is set', () => {
    expect(weekday(d(friday))).toBe(5);
    const es = build('toronto', '', friday);
    expect(types(es)).toEqual(['fajr', 'jumuah', 'asr', 'maghrib', 'isha']);
    const j = es[1]!;
    const day = computeDay(d(friday), settingsFor(city('toronto')))!;
    expect(span(j).start.getTime()).toBe(day.dhuhr.getTime());
    expect(durationMinutes(j)).toBe(45);
    expect(j.description).toContain('Check your masjid');
  });

  it('uses the entered time, and the summer time while DST is in effect', () => {
    const q = 'j=13:30&js=13:45';
    const winter = build('toronto', q, friday).find((e) => e.type === 'jumuah')!;
    const summer = build('toronto', q, summerFriday).find((e) => e.type === 'jumuah')!;
    expect(localHHMM(span(winter).start, 'America/Toronto')).toBe('13:30');
    expect(localHHMM(span(summer).start, 'America/Toronto')).toBe('13:45');
    expect(winter.description).toContain('Jumuʿah time is the one you entered');
  });

  it('can be turned off', () => {
    expect(types(build('toronto', 'jo=0', friday))).toContain('dhuhr');
  });
});

describe('Ramadan', () => {
  it('adds Suhoor ends and the Iftar title during Ramadan', () => {
    const es = build('toronto', '', '2027-02-10');
    expect(types(es)).toEqual(['suhoor', 'fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    const suhoor = es[0]!;
    expect(span(suhoor).start.getTime()).toBe(span(es[1]!).start.getTime());
    expect(suhoor.alarms).toEqual([30]);
    expect(suhoor.busy).toBe(false);
    expect(es.find((e) => e.type === 'maghrib')!.summary).toMatch(
      /^Maghrib · Iftar · Meeting with /,
    );
  });

  it('follows the Hijri adjustment for local moon sighting', () => {
    // Umm al-Qura: 1 Ramadan 1448 = 2027-02-08.
    const firstSuhoor = (extra: string) =>
      build('toronto', extra, '2027-02-06', 5).find((e) => e.type === 'suhoor')!.date;
    expect(firstSuhoor('')).toEqual(d('2027-02-08'));
    expect(firstSuhoor('hj=-1')).toEqual(d('2027-02-09'));
    expect(firstSuhoor('hj=1')).toEqual(d('2027-02-07'));
  });

  it('no Ramadan changes outside Ramadan or when turned off', () => {
    expect(types(build('toronto', '', '2027-03-10'))).not.toContain('suhoor');
    const off = build('toronto', 'x=', '2027-02-10');
    expect(types(off)).not.toContain('suhoor');
    expect(off.find((e) => e.type === 'maghrib')!.summary).not.toContain('Iftar');
  });
});

describe('extras', () => {
  it('Shurūq, Ishrāq and Tahajjud with their own reminders', () => {
    const es = build('toronto', 'x=sit', '2027-04-06');
    expect(types(es)).toEqual([
      'tahajjud',
      'fajr',
      'shurooq',
      'ishraq',
      'dhuhr',
      'asr',
      'maghrib',
      'isha',
    ]);
    const by = (t: string) => es.find((e) => e.type === t)!;
    expect(by('shurooq').summary).toBe('Shurūq · Fajr time ends');
    expect(by('shurooq').alarms).toEqual([]);
    expect(by('ishraq').alarms).toEqual([10]);
    expect(by('tahajjud').alarms).toEqual([0]);
    expect(by('tahajjud').summary).toMatch(/in the last third of the night$/);
    expect(
      (span(by('ishraq')).start.getTime() - span(by('shurooq')).start.getTime()) / 60_000,
    ).toBe(20);
    for (const t of ['shurooq', 'ishraq', 'tahajjud']) expect(by(t).busy).toBe(false);
  });

  it('Friday prep on Thursday after Maghrib', () => {
    const es = build('toronto', 'x=k', '2027-04-08'); // Thursday
    const prep = es.find((e) => e.type === 'fridayprep')!;
    const maghrib = es.find((e) => e.type === 'maghrib')!;
    expect(span(prep).start.getTime()).toBeGreaterThan(span(maghrib).end.getTime());
    expect(build('toronto', 'x=k', '2027-04-07').some((e) => e.type === 'fridayprep')).toBe(false);
  });

  it('Sunnah fast notes the evening before Monday/Thursday and white days', () => {
    const week = build('toronto', 'x=f', '2027-04-04', 7); // Sun 4 Apr → Sat 10 Apr
    const fasts = week.filter((e) => e.type === 'fast');
    expect(fasts.map((e) => weekday(e.date))).toEqual([7, 3]); // Sunday, Wednesday
    expect(fasts[0]!.time.kind).toBe('allDay');
    expect(fasts[0]!.summary).toBe('Sunnah fast tomorrow · Monday');
    // 13 Shawwal 1448 = 2027-03-21 → reminder on 2027-03-20.
    const white = build('toronto', 'x=f', '2027-03-20').find((e) => e.type === 'fast')!;
    expect(white.summary).toMatch(/White day \(13 Shawwāl\)/);
  });

  it('no fast notes for days in Ramadan or on Eid', () => {
    expect(build('toronto', 'x=f', '2027-02-14').some((e) => e.type === 'fast')).toBe(false);
    // 2027-03-09 is Eid al-Fitr (a Tuesday) — evening of the 8th has nothing to remind.
    expect(build('toronto', 'x=f', '2027-03-08').some((e) => e.type === 'fast')).toBe(false);
  });
});

describe('descriptions', () => {
  const reviewed: NameEntry = {
    ...NAMES[0]!,
    reviewStatus: 'reviewed',
    reviewedBy: 'Test Reviewer',
    beforeYouStand: 'Bring the thing you feel worst about.',
    ayah: {
      ref: '7:156',
      surah: 'Al-Aʿrāf',
      arabic: 'test',
      translation: 'Test translation',
      translationSource: 'test',
    },
  };
  const s = settingsFor(city('toronto'));

  it('draft names show only name, meaning and number', () => {
    const text = meetingDescription(NAMES[0]!, SITE, descriptionFooter(SITE, s));
    expect(text).toContain('الرَّحْمَٰن · Name 1 of 99');
    expect(text).toContain('Ar-Raḥmān: The Most Merciful');
    expect(text).not.toContain('Before you stand');
    expect(text).not.toContain('After salām');
    expect(text).not.toContain('/names/');
    expect(text).toContain(`Edit my calendar settings → ${SITE.siteUrl}/?v=1&lat=43.65`);
  });

  it('reviewed names add the ayah, "before you stand" and the reflection link', () => {
    const text = meetingDescription(reviewed, SITE, descriptionFooter(SITE, s));
    expect(text).toContain('"Test translation" (Al-Aʿrāf 7:156)');
    expect(text).toContain('Before you stand: Bring the thing');
    expect(text).toContain(
      `After salām: stay seated for two minutes →\n${SITE.siteUrl}/names/ar-rahman`,
    );
  });

  it('leaves out the ayah line when there is no translation yet', () => {
    const text = meetingDescription(
      { ...reviewed, ayah: { ...reviewed.ayah!, translation: '' } },
      SITE,
      descriptionFooter(SITE, s),
    );
    expect(text).not.toContain('7:156');
  });

  it('compact mode drops the ayah and "before you stand"', () => {
    const text = meetingDescription(
      reviewed,
      { ...SITE, descriptionMode: 'compact' },
      descriptionFooter(SITE, s),
    );
    expect(text).not.toContain('Before you stand');
    expect(text).toContain('/names/ar-rahman');
  });

  const longest = [...NAMES].sort(
    (a, b) => b.transliteration.length - a.transliteration.length,
  )[0]!;
  const heavyName = (translation: number, before: number): NameEntry => ({
    ...longest,
    reviewStatus: 'reviewed',
    ayah: { ...reviewed.ayah!, translation: 'z'.repeat(translation) },
    beforeYouStand: 'y'.repeat(before),
  });
  const jumuahNote = 'Jumuʿah time is the one you entered. Check with your masjid.';

  // §7.3 targets "~900". With the real GitHub Pages address and the pinned edit link, the worst
  // realistic case (longest name, Friday note, content at its budget) is ~1,040: accepted, since
  // it only grows the feed a little, rather than dropping a link (see PLAN.md §7.3).
  it('stays near 1,000 characters for the longest name with realistic settings', () => {
    const typical = settingsFor(
      {
        key: 'x',
        lat: 43.45,
        lng: -80.49,
        tz: 'America/Toronto',
        cc: 'CA',
        loc: 'Kitchener-Waterloo, ON',
      },
      'asr=han&adj=0,0,2,0,3,0&j=13:30&x=rk',
    );
    // Content budget enforced by validate-content: translation ≤ 160, "before you stand" ≤ 140.
    const text = meetingDescription(
      heavyName(CONTENT_LIMITS.ayahTranslation, CONTENT_LIMITS.beforeYouStand),
      SITE,
      descriptionFooter(SITE, typical),
      jumuahNote,
    );
    expect(text.length).toBeLessThan(1100);
    expect(
      meetingDescription(heavyName(160, 140), SITE, descriptionFooter(SITE, typical)).length,
    ).toBeLessThan(1050);
  });

  it('stays bounded even with every setting changed and a 60-char label', () => {
    const big = settingsFor(
      {
        key: 'x',
        lat: -54.8,
        lng: -168.3,
        tz: 'America/Argentina/Ushuaia',
        cc: 'AR',
        loc: 'x'.repeat(60),
      },
      'm=moonsighting&asr=han&isha=late&hlr=sev&adj=-10,-10,-10,-10,-10,-10&j=13:15&js=13:45&x=sitrfk&rem=60,30,10,0&len=20&vis=pub&busy=0&ts=arabic',
    );
    const text = meetingDescription(
      heavyName(160, 140),
      SITE,
      descriptionFooter(SITE, big),
      jumuahNote,
    );
    expect(text.length).toBeLessThan(1300);
  });
});

describe('UIDs', () => {
  it('are unique, stable, and differ by location and Asr setting', () => {
    const a = build('toronto', 'x=sitrfk', '2027-01-01', 60);
    const b = build('toronto', 'x=sitrfk', '2027-01-01', 60);
    expect(new Set(a.map((e) => e.uid)).size).toBe(a.length);
    expect(a.map((e) => e.uid)).toEqual(b.map((e) => e.uid));
    expect(a.find((e) => e.type === 'fajr')!.uid).toMatch(
      new RegExp(`^2027-01-01-fajr-[0-9a-z]{7}@${SITE.uidDomain.replaceAll('.', '\\.')}$`),
    );
    const london = build('london', '', '2027-01-01')[0]!.uid;
    const hanafi = build('toronto', 'asr=han', '2027-01-01')[0]!.uid;
    const fajr = a.find((e) => e.type === 'fajr')!.uid;
    expect(london).not.toBe(fajr);
    expect(hanafi).not.toBe(fajr);
  });

  it('are frozen: subscribers would get duplicates if this format ever changed', () => {
    const uid = (extra: string) => build('toronto', extra, '2027-01-01')[0]!.uid;
    expect(uid('')).toBe(`2027-01-01-fajr-17e5v5b@${SITE.uidDomain}`);
    // A pinned link (m=isna, hlr=mid) is the same calendar as the automatic one.
    expect(uid('m=isna&hlr=mid&isha=std&adj=0,0,0,0,0,0&v=1')).toBe(uid(''));
  });

  it('do not change when unrelated settings change (reminders, title style)', () => {
    const a = build('toronto', '', '2027-01-01')[0]!.uid;
    const b = build('toronto', 'rem=10&ts=name&len=20', '2027-01-01')[0]!.uid;
    expect(b).toBe(a);
  });
});

describe('nextObligatory', () => {
  const s = settingsFor(city('toronto'), 'x=sitk&j=13:30');
  const events = buildEvents({ start: d('2027-01-08'), days: 2, settings: s, site: SITE }); // Fri, Sat

  it('skips extras and picks the next of the five, with Jumuʿah on Friday', () => {
    const fajr = events.find((e) => e.type === 'fajr')!;
    const afterFajr = new Date(span(fajr).start.getTime() + 60_000);
    const next = nextObligatory(events, afterFajr)!;
    expect(next.type).toBe('jumuah');
    expect(localHHMM(next.time.start, 'America/Toronto')).toBe('13:30');
  });

  it("rolls over to tomorrow's Fajr after Isha, and is null past the last one", () => {
    const isha = events.filter((e) => e.type === 'isha');
    const next = nextObligatory(events, new Date(span(isha[0]!).start.getTime() + 1))!;
    expect(next.type).toBe('fajr');
    expect(next.date).toEqual(d('2027-01-09'));
    expect(nextObligatory(events, span(isha[1]!).start)).toBeNull();
  });
});

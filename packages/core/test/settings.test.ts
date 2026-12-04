import { describe, expect, it } from 'vitest';
import {
  DEFAULTS,
  decode,
  defaultSettings,
  encode,
  isLocated,
  normalizedKey,
} from '../src/index.js';

const BASE = 'lat=43.6532&lng=-79.3832&tz=America/Toronto&loc=Toronto, ON&cc=ca';

describe('decode', () => {
  it('reads required params and rounds coordinates to 2 decimals', () => {
    const settings = decode(BASE);
    expect(isLocated(settings)).toBe(true);
    expect(settings.lat).toBe(43.65);
    expect(settings.lng).toBe(-79.38);
    expect(settings.tz).toBe('America/Toronto');
    expect(settings.cc).toBe('CA');
    expect(settings.loc).toBe('Toronto, ON');
  });

  it('uses defaults for everything else', () => {
    const settings = decode(BASE);
    expect({ ...settings, lat: null, lng: null, tz: null, loc: '', cc: '' }).toEqual(DEFAULTS);
  });

  it('is incomplete without lat, lng or tz', () => {
    expect(isLocated(decode(''))).toBe(false);
    expect(isLocated(decode('lat=43&lng=-79'))).toBe(false);
    expect(isLocated(decode('lat=43&tz=America/Toronto'))).toBe(false);
    expect(isLocated(decode('lat=43&lng=-79&tz=Not/AZone'))).toBe(false);
    expect(isLocated(decode('lat=91&lng=-79&tz=America/Toronto'))).toBe(false);
  });

  it('never throws and falls back to defaults on garbage', () => {
    const garbage = [
      'm=nope&asr=x&isha=1&hlr=zz&adj=a,b,c&j=25:00&js=xx&jo=maybe&rem=a,b&len=13&vis=all&busy=2&ts=?&lang=fr&v=-3',
      '%%%&&&==',
      'lat=NaN&lng=Infinity&tz=',
      'adj=999,-999,1',
      'rem=99999,-1,abc',
    ];
    for (const g of garbage) {
      const settings = decode(g);
      expect(settings.method).toBe('auto');
      expect(settings.len).toBe(15);
      expect(settings.v).toBe(1);
    }
    const s = decode('adj=999,-999,1,x');
    expect(s.adj).toEqual({ fajr: 30, sunrise: -30, dhuhr: 1, asr: 0, maghrib: 0, isha: 0 });
    expect(decode('rem=99999,-1,abc').reminders).toEqual([30, 10]);
  });

  it('ignores unknown params', () => {
    expect(decode(`${BASE}&utm_source=x&foo=bar`)).toEqual(decode(BASE));
  });

  it('parses reminders: sorted, unique, empty = none', () => {
    expect(decode('rem=10,30,0,10').reminders).toEqual([30, 10, 0]);
    expect(decode('rem=').reminders).toEqual([]);
  });

  it('parses extras letters', () => {
    expect(decode('x=stk').extras).toEqual({
      shurooq: true,
      ishraq: false,
      tahajjud: true,
      ramadan: false,
      fasts: false,
      fridayPrep: true,
    });
    expect(decode('x=').extras.ramadan).toBe(false);
  });

  it('normalizes Jumuʿah times', () => {
    expect(decode('j=1:30').jumuah).toEqual({ hour: 1, minute: 30 });
    expect(decode('j=13:05&js=14:05').jumuahSummer).toEqual({ hour: 14, minute: 5 });
    expect(decode('j=24:00').jumuah).toBeNull();
    expect(encode(decode('lat=1&lng=1&tz=UTC&j=9:05'))).toContain('j=09:05');
  });

  it('caps and cleans the label', () => {
    const long = 'x'.repeat(100);
    expect(decode(`loc=${long}`).loc).toHaveLength(60);
    expect(decode('loc=a%0Ab%09c').loc).toBe('a b c');
  });
});

describe('hijri adjustment', () => {
  it('accepts −1, 0 and +1 days, and nothing else', () => {
    expect(decode('hj=-1').hijriAdj).toBe(-1);
    expect(decode('hj=1').hijriAdj).toBe(1);
    expect(decode('hj=-0').hijriAdj).toBe(0);
    for (const bad of ['2', '-2', 'x', '']) expect(decode(`hj=${bad}`).hijriAdj).toBe(0);
    expect(encode(decode(`${BASE}&hj=0`))).not.toContain('hj=');
    expect(encode(decode(`${BASE}&hj=-1`))).toContain('hj=-1');
  });
});

describe('encode', () => {
  it('always writes the version and the time-affecting choices, and leaves out other defaults', () => {
    const s = defaultSettings();
    s.lat = 43.65;
    s.lng = -79.38;
    s.tz = 'America/Toronto';
    expect(encode(s)).toBe(
      'v=1&lat=43.65&lng=-79.38&tz=America/Toronto&m=auto&asr=std&isha=std&hlr=auto&adj=0,0,0,0,0,0',
    );
  });

  it('reads a link without a version as version 1', () => {
    expect(decode(BASE).v).toBe(1);
  });

  it('keeps links short and readable but safely escaped', () => {
    const s = decode('lat=1&lng=2&tz=UTC&loc=Toronto, ON %26 Co %231&adj=0,0,2,0,3,0&j=13:30');
    const q = encode(s);
    expect(q).toContain('loc=Toronto,+ON+%26+Co+%231');
    expect(q).toContain('adj=0,0,2,0,3,0');
    expect(q).toContain('j=13:30');
    expect(decode(q)).toEqual(s);
  });

  it('round-trips non-default settings', () => {
    const q =
      'lat=51.51&lng=-0.13&tz=Europe/London&loc=London&cc=GB&m=moonsighting&asr=han&isha=late&hlr=sev' +
      '&adj=1,0,2,0,3,-1&j=13:15&js=13:45&jo=0&x=sitrfk&hj=-1&rem=30,0&len=20&vis=pub&busy=0&ts=arabic';
    const first = decode(q);
    const again = decode(encode(first));
    expect(again).toEqual(first);
  });

  it('produces the same key for equivalent URLs', () => {
    expect(normalizedKey(`cc=ca&tz=America/Toronto&lng=-79.3832&lat=43.6532&loc=Toronto, ON`)).toBe(
      normalizedKey(`${BASE}&m=auto&len=15&junk=1`),
    );
  });
});

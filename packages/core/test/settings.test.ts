import { describe, expect, it } from 'vitest';
import { DEFAULTS, cloneDefaults, decode, encode, normalizedKey } from '../src/index.js';

const BASE = 'lat=43.6532&lng=-79.3832&tz=America/Toronto&loc=Toronto, ON&cc=ca';

describe('decode', () => {
  it('reads required params and rounds coordinates to 2 decimals', () => {
    const { settings, complete } = decode(BASE);
    expect(complete).toBe(true);
    expect(settings.lat).toBe(43.65);
    expect(settings.lng).toBe(-79.38);
    expect(settings.tz).toBe('America/Toronto');
    expect(settings.cc).toBe('CA');
    expect(settings.loc).toBe('Toronto, ON');
  });

  it('uses defaults for everything else', () => {
    const { settings } = decode(BASE);
    expect({ ...settings, lat: null, lng: null, tz: null, loc: '', cc: '' }).toEqual(DEFAULTS);
  });

  it('is incomplete without lat, lng or tz', () => {
    expect(decode('').complete).toBe(false);
    expect(decode('lat=43&lng=-79').complete).toBe(false);
    expect(decode('lat=43&tz=America/Toronto').complete).toBe(false);
    expect(decode('lat=43&lng=-79&tz=Not/AZone').complete).toBe(false);
    expect(decode('lat=91&lng=-79&tz=America/Toronto').complete).toBe(false);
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
      const { settings } = decode(g);
      expect(settings.method).toBe('auto');
      expect(settings.len).toBe(15);
      expect(settings.v).toBe(1);
    }
    const s = decode('adj=999,-999,1,x').settings;
    expect(s.adj).toEqual({ fajr: 30, sunrise: -30, dhuhr: 1, asr: 0, maghrib: 0, isha: 0 });
    expect(decode('rem=99999,-1,abc').settings.reminders).toEqual([30, 10]);
  });

  it('ignores unknown params', () => {
    expect(decode(`${BASE}&utm_source=x&foo=bar`).settings).toEqual(decode(BASE).settings);
  });

  it('parses reminders: sorted, unique, empty = none', () => {
    expect(decode('rem=10,30,0,10').settings.reminders).toEqual([30, 10, 0]);
    expect(decode('rem=').settings.reminders).toEqual([]);
  });

  it('parses extras letters', () => {
    expect(decode('x=stk').settings.extras).toEqual({
      shurooq: true,
      ishraq: false,
      tahajjud: true,
      ramadan: false,
      fasts: false,
      fridayPrep: true,
    });
    expect(decode('x=').settings.extras.ramadan).toBe(false);
  });

  it('normalizes Jumuʿah times', () => {
    expect(decode('j=1:30').settings.jumuah).toBe('01:30');
    expect(decode('j=13:05&js=14:05').settings.jumuahSummer).toBe('14:05');
    expect(decode('j=24:00').settings.jumuah).toBe('');
  });

  it('caps and cleans the label', () => {
    const long = 'x'.repeat(100);
    expect(decode(`loc=${long}`).settings.loc).toHaveLength(60);
    expect(decode('loc=a%0Ab%09c').settings.loc).toBe('a b c');
  });
});

describe('encode', () => {
  it('leaves out defaults', () => {
    const s = cloneDefaults();
    s.lat = 43.65;
    s.lng = -79.38;
    s.tz = 'America/Toronto';
    expect(encode(s)).toBe('lat=43.65&lng=-79.38&tz=America/Toronto');
  });

  it('keeps links short and readable but safely escaped', () => {
    const s = decode(
      'lat=1&lng=2&tz=UTC&loc=Toronto, ON %26 Co %231&adj=0,0,2,0,3,0&j=13:30',
    ).settings;
    const q = encode(s);
    expect(q).toContain('loc=Toronto,+ON+%26+Co+%231');
    expect(q).toContain('adj=0,0,2,0,3,0');
    expect(q).toContain('j=13:30');
    expect(decode(q).settings).toEqual(s);
  });

  it('round-trips non-default settings', () => {
    const q =
      'lat=51.51&lng=-0.13&tz=Europe/London&loc=London&cc=GB&m=moonsighting&asr=han&isha=late&hlr=sev' +
      '&adj=1,0,2,0,3,-1&j=13:15&js=13:45&jo=0&x=sitrfk&rem=30,0&len=20&vis=pub&busy=0&ts=arabic';
    const first = decode(q).settings;
    const again = decode(encode(first)).settings;
    expect(again).toEqual(first);
  });

  it('produces the same key for equivalent URLs', () => {
    expect(normalizedKey(`cc=ca&tz=America/Toronto&lng=-79.3832&lat=43.6532&loc=Toronto, ON`)).toBe(
      normalizedKey(`${BASE}&m=auto&len=15&junk=1`),
    );
  });
});

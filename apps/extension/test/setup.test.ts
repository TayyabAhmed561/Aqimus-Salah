import { describe, expect, it } from 'vitest';
import { calendarLinks, decode, isLocated } from '@aqimus/core';
import { SITE } from '../../../config/site.js';
import { parseSetupLink } from '../src/setup.js';

// As the site hands it out: version and time choices always written, method pinned.
const query =
  'v=1&lat=43.65&lng=-79.38&tz=America/Toronto&loc=Toronto,+ON&cc=CA' +
  '&m=isna&asr=han&isha=std&hlr=mid&adj=0,0,0,0,0,0&rem=10';
const settings = decode(query);
if (!isLocated(settings)) throw new Error('fixture');
const links = calendarLinks(settings, SITE);

describe('parseSetupLink', () => {
  it('accepts every link the site hands out', () => {
    for (const link of [
      links.feed,
      links.webcal,
      links.google,
      links.download,
      `${SITE.siteUrl}/?${query}`,
      `?${query}`,
      query,
      `  ${links.feed}\n`,
    ]) {
      expect(parseSetupLink(link), link).toEqual(settings);
    }
  });

  it('accepts the Outlook link (which carries one reminder)', () => {
    expect(parseSetupLink(links.outlook)).toMatchObject({
      lat: 43.65,
      asr: 'han',
      reminders: [10],
    });
  });

  it('rejects links without a location', () => {
    expect(parseSetupLink('https://example.org/')).toBeNull();
    expect(parseSetupLink('hello')).toBeNull();
    expect(parseSetupLink('')).toBeNull();
  });
});

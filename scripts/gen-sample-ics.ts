/**
 * Writes sample .ics files to samples/ for manual import testing (PLAN.md §14, Phase 1).
 * The window covers Ramadan 1448 and every 2027 DST change in the sample cities.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  CALENDAR_BASE_NAME,
  addDays,
  buildEvents,
  computeDay,
  decode,
  isLocated,
  parseIsoDate,
  serialize,
  toIsoDate,
  type SiteInfo,
} from '../packages/core/src/index.js';
import * as site from '../config/site.js';

const SITE: SiteInfo = {
  siteName: site.SITE_NAME,
  siteUrl: site.SITE_URL,
  domain: site.DOMAIN,
  anchorDate: site.ANCHOR_DATE,
  descriptionMode: site.DESCRIPTION_MODE,
  feedDaysBehind: site.FEED_DAYS_BEHIND,
  feedDaysAhead: site.FEED_DAYS_AHEAD,
  downloadDays: site.DOWNLOAD_DAYS,
};

const START = '2027-02-01';
const DAYS = 310; // → 2027-12-07
const NOW = new Date('2027-01-15T12:00:00Z'); // fixed so files are reproducible

interface Sample {
  file: string;
  label: string;
  query: string;
  dstDates: string[];
}

const toronto = 'lat=43.65&lng=-79.38&tz=America/Toronto&cc=CA&loc=Toronto, ON';
const SAMPLES: Sample[] = [
  {
    file: 'toronto-standard',
    label: 'Toronto · Standard Asr',
    query: `${toronto}&j=13:30&js=13:45`,
    dstDates: ['2027-03-14', '2027-11-07'],
  },
  {
    file: 'toronto-hanafi',
    label: 'Toronto · Hanafi Asr',
    query: `${toronto}&asr=han`,
    dstDates: ['2027-03-14', '2027-11-07'],
  },
  {
    file: 'toronto-all-extras',
    label: 'Toronto · all extras',
    query: `${toronto}&x=sitrfk&rem=30,10,0`,
    dstDates: ['2027-03-14'],
  },
  {
    file: 'kitchener',
    label: 'Kitchener',
    query: 'lat=43.45&lng=-80.49&tz=America/Toronto&cc=CA&loc=Kitchener, ON',
    dstDates: ['2027-03-14', '2027-11-07'],
  },
  {
    file: 'london',
    label: 'London',
    query: 'lat=51.51&lng=-0.13&tz=Europe/London&cc=GB&loc=London',
    dstDates: ['2027-03-28', '2027-10-31'],
  },
  {
    file: 'riyadh',
    label: 'Riyadh',
    query: 'lat=24.71&lng=46.68&tz=Asia/Riyadh&cc=SA&loc=Riyadh',
    dstDates: [],
  },
  {
    file: 'jakarta',
    label: 'Jakarta',
    query: 'lat=-6.21&lng=106.85&tz=Asia/Jakarta&cc=ID&loc=Jakarta',
    dstDates: [],
  },
  {
    file: 'oslo',
    label: 'Oslo',
    query: 'lat=59.91&lng=10.75&tz=Europe/Oslo&cc=NO&loc=Oslo',
    dstDates: ['2027-03-28', '2027-10-31'],
  },
  {
    file: 'sydney',
    label: 'Sydney',
    query: 'lat=-33.87&lng=151.21&tz=Australia/Sydney&cc=AU&loc=Sydney',
    dstDates: ['2027-04-04', '2027-10-03'],
  },
];

const outDir = fileURLToPath(new URL('../samples/', import.meta.url));
mkdirSync(outDir, { recursive: true });

const rows: string[] = [];
const fmt = (d: Date, tz: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d);

for (const s of SAMPLES) {
  const settings = decode(s.query).settings;
  if (!isLocated(settings)) throw new Error(`bad sample ${s.file}`);
  const events = buildEvents({ start: parseIsoDate(START), days: DAYS, settings, site: SITE });
  const ics = serialize(events, {
    name: `${CALENDAR_BASE_NAME} (Sample: ${s.label})`,
    description: `Sample feed for testing. ${START} + ${DAYS} days. Not for daily use.`,
    prodId: `-//${SITE.siteName}//Sample 1.0//EN`,
    now: NOW,
  });
  const path = `${outDir}${s.file}.ics`;
  writeFileSync(path, ics);
  console.log(`${s.file}.ics  ${events.length} events  ${(ics.length / 1024).toFixed(0)} KB`);

  for (const iso of s.dstDates) {
    for (const date of [addDays(parseIsoDate(iso), -1), parseIsoDate(iso)]) {
      const day = computeDay(date, settings)!;
      const tz = settings.tz;
      rows.push(
        `| ${s.label} | ${toIsoDate(date)} | ` +
          [day.fajr, day.sunrise, day.dhuhr, day.asr, day.maghrib, day.isha]
            .map((x) => fmt(x, tz))
            .join(' | ') +
          ' |',
      );
    }
  }
}

console.log('\nLocal times around DST changes (check these in your calendar app):\n');
console.log('| Sample | Date | Fajr | Sunrise | Dhuhr | Asr | Maghrib | Isha |');
console.log('|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(r);

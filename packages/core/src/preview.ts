import { NAMES, type NameEntry } from './content.js';
import { localDateOf, toIsoDate } from './dates.js';
import { buildEvents, type CalEvent } from './events.js';
import { hijriLabel, localHijri, type HijriParts } from './hijri.js';
import { METHODS, resolveMethod } from './methods.js';
import { nameForDate } from './names.js';
import type { ConcreteMethodId, LocatedSettings } from './settings.js';
import type { SiteInfo } from './site.js';
import { locationLabel } from './text.js';
import { computeDay, type PrayerDay } from './times.js';

/**
 * Today at a location, exactly as the calendar will show it. Shared by the
 * feed's /preview.json, the settings screen and the extension. Dates become
 * ISO strings when sent as JSON.
 */
export interface Preview {
  date: string;
  hijri: HijriParts & { label: string };
  location: string;
  method: { id: ConcreteMethodId; label: string };
  name: Pick<NameEntry, 'number' | 'slug' | 'arabic' | 'transliteration' | 'meaning'>;
  times: Pick<PrayerDay, 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'>;
  events: CalEvent[];
}

export function buildPreview(s: LocatedSettings, now: Date, site: SiteInfo): Preview | null {
  const date = localDateOf(now, s.tz);
  const day = computeDay(date, s);
  if (!day) return null;
  const { number, slug, arabic, transliteration, meaning } = nameForDate(
    date,
    NAMES,
    site.anchorDate,
  );
  const { fajr, sunrise, dhuhr, asr, maghrib, isha } = day;
  const hijri = localHijri(date, s);
  const method = resolveMethod(s.method, s.cc);
  return {
    date: toIsoDate(date),
    hijri: { ...hijri, label: `${hijriLabel(hijri)} ${hijri.year}` },
    location: locationLabel(s),
    method: { id: method, label: METHODS[method].label },
    name: { number, slug, arabic, transliteration, meaning },
    times: { fajr, sunrise, dhuhr, asr, maghrib, isha },
    events: buildEvents({ start: date, days: 1, settings: s, site }),
  };
}

import type { NameEntry } from './content.js';
import { encode, type LocatedSettings, type TitleStyle } from './settings.js';
import type { SiteInfo } from './site.js';

export const LABELS = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
  jumuah: 'Jumuʿah',
  ishraq: 'Ishrāq',
  tahajjud: 'Tahajjud',
  shurooq: 'Shurūq',
} as const;

export const SHUROOQ_TITLE = `${LABELS.shurooq} · Fajr time ends`;
export const SUHOOR_TITLE = 'Suhoor ends';
export const FRIDAY_PREP_TITLE = `Friday prep · Tomorrow is ${LABELS.jumuah}`;
export const TAHAJJUD_SUFFIX = ' in the last third of the night';

export const JUMUAH_NOTE_ENTERED = 'Jumuʿah time is the one you entered. Check with your masjid.';
export const JUMUAH_NOTE_DHUHR =
  'Shown at Dhuhr time. Check your masjid’s Jumuʿah time and add it in your settings.';
export const ISHRAQ_NOTE = 'The Ḍuḥā window runs until shortly before Dhuhr.';

const HIJRI_SHIFT: Record<LocatedSettings['hijriAdj'], string> = {
  [-1]: ', one day behind as you chose',
  0: '',
  1: ', one day ahead as you chose',
};

/** Where the Hijri dates come from, and how to match local moon sighting. */
export function hijriNote(adjust: LocatedSettings['hijriAdj']): string {
  return (
    `Hijri dates follow the Umm al-Qura calendar${HIJRI_SHIFT[adjust]}. ` +
    'If your local moon sighting differs, change it in your settings.'
  );
}

export function nameLabel(name: NameEntry, style: TitleStyle): string {
  switch (style) {
    case 'meaning':
      return `${name.transliteration} (${name.meaning})`;
    case 'name':
      return name.transliteration;
    case 'arabic':
      return `${name.arabic} (${name.transliteration})`;
  }
}

/** `{label} · Meeting with {Name}`. The name is always present. */
export function meetingTitle(label: string, name: NameEntry, style: TitleStyle): string {
  return `${label} · Meeting with ${nameLabel(name, style)}`;
}

export function locationLabel(s: LocatedSettings): string {
  return s.loc || `${s.lat.toFixed(2)}, ${s.lng.toFixed(2)}`;
}

export function namePageUrl(site: SiteInfo, name: NameEntry): string {
  return `${site.siteUrl}/names/${name.slug}`;
}

export function editUrl(site: SiteInfo, s: LocatedSettings): string {
  return `${site.siteUrl}/?${encode(s)}`;
}

/**
 * Lines shared by every description: where the times are for, and how to
 * change them. The same for every event in a feed, so it is built once.
 */
export function descriptionFooter(site: SiteInfo, s: LocatedSettings): string {
  return [
    `Times for ${locationLabel(s)} · Travelling? → ${site.siteUrl}/travel`,
    `Edit my calendar settings → ${editUrl(site, s)}`,
  ].join('\n');
}

/**
 * The single description template for every "meeting" event (§7.3).
 * Draft names show only the name, meaning and number: the ayah, "before you
 * stand" line and reflection link appear only once an entry is reviewed.
 */
export function meetingDescription(
  name: NameEntry,
  site: SiteInfo,
  footer: string,
  note?: string,
): string {
  const reviewed = name.reviewStatus === 'reviewed';
  const full = reviewed && site.descriptionMode === 'full';
  const translation = name.ayah?.translation.trim();
  const before = name.beforeYouStand.trim();

  const blocks = [
    'Your next meeting is with your Rabb.',
    note,
    `${name.arabic} · Name ${name.number} of 99\n${name.transliteration}: ${name.meaning}`,
    full && name.ayah && translation && `"${translation}" (${name.ayah.surah} ${name.ayah.ref})`,
    full && before && `Before you stand: ${before}`,
    reviewed && `After salām: stay seated for two minutes →\n${namePageUrl(site, name)}`,
    `Adhkār after salah → ${site.siteUrl}/adhkar\n${footer}`,
  ];
  return blocks.filter(Boolean).join('\n\n');
}

/** Description for non-meeting markers (Shurūq, Suhoor, fasts, Friday prep). */
export function markerDescription(lead: string[], footer: string): string {
  return `${lead.join('\n')}\n\n${footer}`;
}

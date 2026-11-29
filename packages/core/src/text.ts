import type { NameEntry } from './content.js';
import { isReviewed } from './names.js';
import { encode, type Settings, type TitleStyle } from './settings.js';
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

export type MeetingKind = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'jumuah' | 'ishraq';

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

/** `{Prayer} · Meeting with {Name}`. The name is always present. */
export function meetingTitle(kind: MeetingKind, name: NameEntry, style: TitleStyle): string {
  return `${LABELS[kind]} · Meeting with ${nameLabel(name, style)}`;
}

export function iftarTitle(name: NameEntry, style: TitleStyle): string {
  return `${LABELS.maghrib} · Iftar · Meeting with ${nameLabel(name, style)}`;
}

export function tahajjudTitle(name: NameEntry, style: TitleStyle): string {
  return `${LABELS.tahajjud} · Meeting with ${nameLabel(name, style)} in the last third of the night`;
}

export const SHUROOQ_TITLE = `${LABELS.shurooq} · Fajr time ends`;
export const SUHOOR_TITLE = 'Suhoor ends';
export const FRIDAY_PREP_TITLE = `Friday prep · Tomorrow is ${LABELS.jumuah}`;

export const JUMUAH_NOTE_ENTERED = 'Jumuʿah time is the one you entered. Check with your masjid.';
export const JUMUAH_NOTE_DHUHR =
  'Shown at Dhuhr time. Check your masjid’s Jumuʿah time and add it in your settings.';

export function locationLabel(s: Settings): string {
  if (s.loc) return s.loc;
  if (s.lat !== null && s.lng !== null) return `${s.lat.toFixed(2)}, ${s.lng.toFixed(2)}`;
  return 'your location';
}

export function namePageUrl(site: SiteInfo, name: NameEntry): string {
  return `${site.siteUrl}/names/${name.slug}`;
}

export function editUrl(site: SiteInfo, s: Settings): string {
  const q = encode(s);
  return q ? `${site.siteUrl}/?${q}` : `${site.siteUrl}/`;
}

/** Footer lines shared by every event description. */
export function footer(site: SiteInfo, s: Settings, opts: { adhkar: boolean }): string[] {
  const lines: string[] = [];
  if (opts.adhkar) lines.push(`Adhkār after salah → ${site.siteUrl}/adhkar`);
  lines.push(`Times for ${locationLabel(s)} · Travelling? → ${site.siteUrl}/travel`);
  lines.push(`Edit my calendar settings → ${editUrl(site, s)}`);
  return lines;
}

/**
 * The single description template for every "meeting" event (§7.3).
 * Draft names show only the name, meaning and number: the ayah, "before you
 * stand" line and reflection link appear only once an entry is reviewed.
 */
export function meetingDescription(
  name: NameEntry,
  site: SiteInfo,
  s: Settings,
  opts: { note?: string; adhkar?: boolean } = {},
): string {
  const reviewed = isReviewed(name);
  const full = site.descriptionMode === 'full';
  const blocks: string[][] = [];

  blocks.push(['Your next meeting is with your Rabb.']);
  if (opts.note) blocks.push([opts.note]);
  blocks.push([
    `${name.arabic} · Name ${name.number} of 99`,
    `${name.transliteration}: ${name.meaning}`,
  ]);

  if (reviewed && full) {
    const a = name.ayah;
    if (a && a.translation.trim()) blocks.push([`"${a.translation.trim()}" (${a.surah} ${a.ref})`]);
    if (name.beforeYouStand.trim())
      blocks.push([`Before you stand: ${name.beforeYouStand.trim()}`]);
  }
  if (reviewed) {
    blocks.push([`After salām: stay seated for two minutes →`, namePageUrl(site, name)]);
  }

  blocks.push(footer(site, s, { adhkar: opts.adhkar ?? true }));
  return blocks.map((b) => b.join('\n')).join('\n\n');
}

/** Description for non-meeting markers (Shurūq, Suhoor, fasts, Friday prep). */
export function markerDescription(lead: string[], site: SiteInfo, s: Settings): string {
  return [lead.join('\n'), footer(site, s, { adhkar: false }).join('\n')].join('\n\n');
}

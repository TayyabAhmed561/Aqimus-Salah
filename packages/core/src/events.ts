import { NAMES, type NameEntry } from './content.js';
import {
  addDays,
  addMinutes,
  instantAt,
  isInDst,
  toIsoDate,
  weekday,
  type LocalDate,
} from './dates.js';
import { fnv1a } from './hash.js';
import {
  hijriLabel,
  isNoFastReminderDay,
  isRamadan,
  isWhiteDay,
  localHijri,
  type HijriParts,
} from './hijri.js';
import { resolveMethod } from './methods.js';
import { nameForDate } from './names.js';
import type { LocatedSettings } from './settings.js';
import type { SiteInfo } from './site.js';
import {
  FRIDAY_PREP_TITLE,
  ISHRAQ_NOTE,
  hijriNote,
  JUMUAH_NOTE_DHUHR,
  JUMUAH_NOTE_ENTERED,
  LABELS,
  SHUROOQ_TITLE,
  SUHOOR_TITLE,
  TAHAJJUD_SUFFIX,
  descriptionFooter,
  markerDescription,
  meetingDescription,
  meetingTitle,
  namePageUrl,
} from './text.js';
import { createDayCalculator, type PrayerDay } from './times.js';

export type EventType =
  | 'tahajjud'
  | 'suhoor'
  | 'fajr'
  | 'shurooq'
  | 'ishraq'
  | 'dhuhr'
  | 'jumuah'
  | 'asr'
  | 'maghrib'
  | 'fridayprep'
  | 'isha'
  | 'fast'
  | 'incomplete';

/** When an event happens: a span of instants, or the whole of its local `date`. */
export type EventTime = { kind: 'timed'; start: Date; end: Date } | { kind: 'allDay' };

export interface CalEvent {
  uid: string;
  type: EventType;
  /** The local date this event belongs to (name rotation, Friday detection, all-day date). */
  date: LocalDate;
  time: EventTime;
  summary: string;
  description: string;
  url?: string;
  visibility: 'PRIVATE' | 'PUBLIC';
  busy: boolean;
  /** Minutes before start; 0 = at start. */
  alarms: number[];
}

export const JUMUAH_MINUTES = 45;
export const MARKER_MINUTES = 5;
const NOON = { hour: 12, minute: 0 };

/** Short, stable hash so different locations/settings never share UIDs. */
export function locationHash(s: LocatedSettings): string {
  const method = resolveMethod(s.method, s.cc);
  return fnv1a(`${s.lat.toFixed(2)},${s.lng.toFixed(2)},${method},${s.asr}`);
}

// ── One day ──────────────────────────────────────────────────────────────────

interface Day {
  date: LocalDate;
  times: PrayerDay;
  name: NameEntry;
  hijri: HijriParts;
  s: LocatedSettings;
  site: SiteInfo;
  hash: string;
  /** The description footer: the same for every event in the feed. */
  footer: string;
}

/** A rule produces at most one event for a day. The day is the ordered list of rules. */
type DayRule = (d: Day) => CalEvent | null;

const timed = (start: Date, minutes: number): EventTime => ({
  kind: 'timed',
  start,
  end: addMinutes(start, minutes),
});

function event(
  d: Day,
  type: EventType,
  fields: Pick<CalEvent, 'time' | 'summary' | 'description' | 'busy' | 'alarms' | 'url'>,
): CalEvent {
  return {
    uid: `${toIsoDate(d.date)}-${type}-${d.hash}@${d.site.uidDomain}`,
    type,
    date: d.date,
    visibility: d.s.vis === 'pub' ? 'PUBLIC' : 'PRIVATE',
    ...fields,
  };
}

interface MeetingOptions {
  suffix?: string;
  minutes?: number;
  alarms?: number[];
  busy?: boolean;
  note?: string;
}

/** A "meeting with {Name}" event: user's length, reminders and busy status unless overridden. */
function meeting(d: Day, type: EventType, label: string, start: Date, o: MeetingOptions = {}) {
  return event(d, type, {
    time: timed(start, o.minutes ?? d.s.len),
    summary: meetingTitle(label, d.name, d.s.titleStyle) + (o.suffix ?? ''),
    description: meetingDescription(d.name, d.site, d.footer, o.note),
    url: namePageUrl(d.site, d.name),
    busy: o.busy ?? d.s.busy,
    alarms: o.alarms ?? d.s.reminders,
  });
}

/** A short, free, informational marker (Shurūq, Suhoor ends, Friday prep). */
function marker(
  d: Day,
  type: EventType,
  summary: string,
  start: Date,
  lead: string[],
  alarms: number[] = [],
) {
  return event(d, type, {
    time: timed(start, MARKER_MINUTES),
    summary,
    description: markerDescription(lead, d.footer),
    busy: false,
    alarms,
  });
}

const inRamadan = (d: Day) => d.s.extras.ramadan && isRamadan(d.hijri);

const prayer =
  (kind: 'fajr' | 'asr' | 'isha'): DayRule =>
  (d) =>
    meeting(d, kind, LABELS[kind], d.times[kind]);

const tahajjud: DayRule = (d) =>
  d.s.extras.tahajjud
    ? meeting(d, 'tahajjud', LABELS.tahajjud, d.times.tahajjud, {
        suffix: TAHAJJUD_SUFFIX,
        alarms: [0],
        busy: false,
      })
    : null;

const suhoor: DayRule = (d) =>
  inRamadan(d)
    ? marker(d, 'suhoor', SUHOOR_TITLE, d.times.fajr, ['Suhoor ends at Fajr.'], [30])
    : null;

const shurooq: DayRule = (d) =>
  d.s.extras.shurooq
    ? marker(d, 'shurooq', SHUROOQ_TITLE, d.times.sunrise, ['Fajr time ends at sunrise.'])
    : null;

const ishraq: DayRule = (d) =>
  d.s.extras.ishraq
    ? meeting(d, 'ishraq', LABELS.ishraq, d.times.ishraq, {
        alarms: [10],
        busy: false,
        note: ISHRAQ_NOTE,
      })
    : null;

/** Dhuhr, or Jumuʿah in its place on Fridays: at the masjid's time if one was entered. */
const midday: DayRule = (d) => {
  if (weekday(d.date) !== 5 || !d.s.jumuahOn)
    return meeting(d, 'dhuhr', LABELS.dhuhr, d.times.dhuhr);
  const summer = isInDst(instantAt(d.date, NOON, d.s.tz), d.s.tz) ? d.s.jumuahSummer : null;
  const clock = summer ?? d.s.jumuah;
  return meeting(
    d,
    'jumuah',
    LABELS.jumuah,
    clock ? instantAt(d.date, clock, d.s.tz) : d.times.dhuhr,
    {
      minutes: JUMUAH_MINUTES,
      busy: true,
      note: clock ? JUMUAH_NOTE_ENTERED : JUMUAH_NOTE_DHUHR,
    },
  );
};

const maghrib: DayRule = (d) =>
  meeting(
    d,
    'maghrib',
    inRamadan(d) ? `${LABELS.maghrib} · Iftar` : LABELS.maghrib,
    d.times.maghrib,
  );

/** Thursday after Maghrib, clear of the Maghrib event itself. */
const fridayPrep: DayRule = (d) => {
  if (!d.s.extras.fridayPrep || weekday(d.date) !== 4) return null;
  const start = addMinutes(d.times.maghrib, d.s.len + 5);
  return marker(d, 'fridayprep', FRIDAY_PREP_TITLE, start, [
    'Tomorrow is Jumuʿah.',
    `Friday checklist → ${d.site.siteUrl}/friday`,
  ]);
};

/** Why tomorrow is a sunnah fast day, or null if it isn't (or must not be). */
function fastReason(tomorrow: LocalDate, s: LocatedSettings): string | null {
  const h = localHijri(tomorrow, s);
  if (isNoFastReminderDay(h)) return null;
  const wd = weekday(tomorrow);
  const reasons = [
    wd === 1 && 'Monday',
    wd === 4 && 'Thursday',
    isWhiteDay(h) && `White day (${hijriLabel(h)})`,
  ].filter((r): r is string => Boolean(r));
  return reasons.length ? reasons.join(' · ') : null;
}

/** An all-day note on the evening before a sunnah fast. */
const sunnahFastNote: DayRule = (d) => {
  const reason = d.s.extras.fasts ? fastReason(addDays(d.date, 1), d.s) : null;
  if (!reason) return null;
  return event(d, 'fast', {
    time: { kind: 'allDay' },
    summary: `Sunnah fast tomorrow · ${reason}`,
    description: markerDescription(
      [
        `Tomorrow: ${reason}.`,
        'If you plan to fast, make your intention and remember suhoor.',
        hijriNote(d.s.hijriAdj),
      ],
      d.footer,
    ),
    busy: false,
    alarms: [],
  });
};

/** The day, in order. Each rule decides for itself whether it applies. */
const DAY_RULES: DayRule[] = [
  tahajjud,
  suhoor,
  prayer('fajr'),
  shurooq,
  ishraq,
  midday,
  prayer('asr'),
  maghrib,
  fridayPrep,
  prayer('isha'),
  sunnahFastNote,
];

// ── A range of days ──────────────────────────────────────────────────────────

export interface BuildEventsOptions {
  /** First local date (in the location's zone). */
  start: LocalDate;
  days: number;
  settings: LocatedSettings;
  site: SiteInfo;
}

/** Every calendar event for a range of local dates, in chronological order. Pure. */
export function buildEvents({ start, days, settings: s, site }: BuildEventsOptions): CalEvent[] {
  const hash = locationHash(s);
  const footer = descriptionFooter(site, s);
  const computeDay = createDayCalculator(s);
  return Array.from({ length: days }, (_, i) => addDays(start, i)).flatMap((date) => {
    const times = computeDay(date);
    if (!times) return []; // never fail the whole feed for one bad day
    const name = nameForDate(date, NAMES, site.anchorDate);
    const day: Day = { date, times, name, hijri: localHijri(date, s), s, site, hash, footer };
    return DAY_RULES.map((rule) => rule(day)).filter((e): e is CalEvent => e !== null);
  });
}

/** The five daily prayers, with Jumuʿah standing in for Dhuhr on Fridays. */
export const OBLIGATORY: ReadonlySet<EventType> = new Set([
  'fajr',
  'dhuhr',
  'jumuah',
  'asr',
  'maghrib',
  'isha',
]);

export type TimedEvent = CalEvent & { time: Extract<EventTime, { kind: 'timed' }> };

export const isObligatory = (e: CalEvent): e is TimedEvent =>
  OBLIGATORY.has(e.type) && e.time.kind === 'timed';

/** The next obligatory prayer starting after `now`, exactly as the calendar has it. */
export function nextObligatory(events: CalEvent[], now: Date): TimedEvent | null {
  return events.filter(isObligatory).find((e) => e.time.start > now) ?? null;
}

/** The single event shown when a feed link is missing location data. */
export function incompleteEvent(date: LocalDate, site: SiteInfo): CalEvent {
  return {
    uid: `incomplete-${toIsoDate(date)}@${site.uidDomain}`,
    type: 'incomplete',
    date,
    time: { kind: 'allDay' },
    summary: 'Your prayer calendar link is incomplete',
    description: `Your link is incomplete. Set it up again at ${site.siteUrl}`,
    url: site.siteUrl,
    visibility: 'PRIVATE',
    busy: false,
    alarms: [],
  };
}

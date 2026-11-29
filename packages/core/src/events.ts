import type { NameEntry } from './content.js';
import { NAMES } from './content.js';
import { addDays, instantAt, isInDst, toIsoDate, weekday, type LocalDate } from './dates.js';
import { fnv1a } from './hash.js';
import { hijriMonthName, hijriParts, isNoFastReminderDay, isRamadan, isWhiteDay } from './hijri.js';
import { resolveMethod } from './methods.js';
import { nameForDate } from './names.js';
import type { SiteInfo } from './site.js';
import {
  FRIDAY_PREP_TITLE,
  JUMUAH_NOTE_DHUHR,
  JUMUAH_NOTE_ENTERED,
  SHUROOQ_TITLE,
  SUHOOR_TITLE,
  iftarTitle,
  markerDescription,
  meetingDescription,
  meetingTitle,
  namePageUrl,
  tahajjudTitle,
} from './text.js';
import { computeDay, type LocatedSettings, type PrayerDay } from './times.js';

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

export interface CalEvent {
  uid: string;
  type: EventType;
  /** The local date this event belongs to (name rotation, Friday detection). */
  date: LocalDate;
  start: Date;
  end: Date;
  /** All-day events are serialized as VALUE=DATE on `date`. */
  allDay: boolean;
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

const MIN = 60_000;
const plus = (d: Date, minutes: number) => new Date(d.getTime() + minutes * MIN);

/** Short, stable hash so different locations/settings never share UIDs. */
export function locationHash(s: LocatedSettings): string {
  const method = resolveMethod(s.method, s.cc);
  return fnv1a(`${s.lat.toFixed(2)},${s.lng.toFixed(2)},${method},${s.asr}`);
}

function parseClock(hhmm: string): [number, number] {
  const [h, m] = hhmm.split(':').map(Number);
  return [h ?? 0, m ?? 0];
}

interface DayContext {
  date: LocalDate;
  day: PrayerDay;
  name: NameEntry;
  s: LocatedSettings;
  site: SiteInfo;
  hash: string;
}

function makeEvent(
  ctx: DayContext,
  type: EventType,
  fields: Omit<CalEvent, 'uid' | 'type' | 'date' | 'visibility' | 'allDay'> & { allDay?: boolean },
): CalEvent {
  return {
    uid: `${toIsoDate(ctx.date)}-${type}-${ctx.hash}@${ctx.site.domain}`,
    type,
    date: ctx.date,
    visibility: ctx.s.vis === 'pub' ? 'PUBLIC' : 'PRIVATE',
    allDay: fields.allDay ?? false,
    ...fields,
  };
}

function jumuahStart(ctx: DayContext): { start: Date; note: string } {
  const { s, date, day } = ctx;
  const inDst = isInDst(instantAt(date, 12, 0, s.tz), s.tz);
  const clock = inDst && s.jumuahSummer ? s.jumuahSummer : s.jumuah;
  if (!clock) return { start: day.dhuhr, note: JUMUAH_NOTE_DHUHR };
  const [h, m] = parseClock(clock);
  return { start: instantAt(date, h, m, s.tz), note: JUMUAH_NOTE_ENTERED };
}

function fastReason(tomorrow: LocalDate): string | null {
  if (isRamadan(tomorrow) || isNoFastReminderDay(tomorrow)) return null;
  const reasons: string[] = [];
  const wd = weekday(tomorrow);
  if (wd === 1) reasons.push('Monday');
  if (wd === 4) reasons.push('Thursday');
  if (isWhiteDay(tomorrow)) {
    const h = hijriParts(tomorrow);
    reasons.push(`White day (${h.day} ${hijriMonthName(h.month)})`);
  }
  return reasons.length ? reasons.join(' · ') : null;
}

function eventsForDay(ctx: DayContext): CalEvent[] {
  const { s, site, day, name } = ctx;
  const out: CalEvent[] = [];
  const len = s.len;
  const style = s.titleStyle;
  const url = namePageUrl(site, name);
  const ramadan = s.extras.ramadan && isRamadan(ctx.date);
  const isFriday = weekday(ctx.date) === 5;
  const meeting = (
    type: EventType,
    title: string,
    start: Date,
    opts: { minutes?: number; alarms?: number[]; busy?: boolean; note?: string } = {},
  ) =>
    out.push(
      makeEvent(ctx, type, {
        start,
        end: plus(start, opts.minutes ?? len),
        summary: title,
        description: meetingDescription(name, site, s, opts.note ? { note: opts.note } : {}),
        url,
        busy: opts.busy ?? s.busy,
        alarms: opts.alarms ?? s.reminders,
      }),
    );
  const marker = (
    type: EventType,
    title: string,
    start: Date,
    lead: string[],
    alarms: number[] = [],
  ) =>
    out.push(
      makeEvent(ctx, type, {
        start,
        end: plus(start, MARKER_MINUTES),
        summary: title,
        description: markerDescription(lead, site, s),
        busy: false,
        alarms,
      }),
    );

  if (s.extras.tahajjud) {
    meeting('tahajjud', tahajjudTitle(name, style), day.tahajjud, { alarms: [0], busy: false });
  }
  if (ramadan) {
    marker('suhoor', SUHOOR_TITLE, day.fajr, ['Suhoor ends at Fajr.'], [30]);
  }
  meeting('fajr', meetingTitle('fajr', name, style), day.fajr);
  if (s.extras.shurooq) {
    marker('shurooq', SHUROOQ_TITLE, day.sunrise, ['Fajr time ends at sunrise.']);
  }
  if (s.extras.ishraq) {
    meeting('ishraq', meetingTitle('ishraq', name, style), day.ishraq, {
      alarms: [10],
      busy: false,
      note: 'The Ḍuḥā window runs until shortly before Dhuhr.',
    });
  }
  if (isFriday && s.jumuahOn) {
    const { start, note } = jumuahStart(ctx);
    meeting('jumuah', meetingTitle('jumuah', name, style), start, {
      minutes: JUMUAH_MINUTES,
      busy: true,
      note,
    });
  } else {
    meeting('dhuhr', meetingTitle('dhuhr', name, style), day.dhuhr);
  }
  meeting('asr', meetingTitle('asr', name, style), day.asr);
  meeting(
    'maghrib',
    ramadan ? iftarTitle(name, style) : meetingTitle('maghrib', name, style),
    day.maghrib,
  );
  if (s.extras.fridayPrep && weekday(ctx.date) === 4) {
    marker('fridayprep', FRIDAY_PREP_TITLE, plus(day.maghrib, len + 5), [
      'Tomorrow is Jumuʿah.',
      `Friday checklist → ${site.siteUrl}/friday`,
    ]);
  }
  meeting('isha', meetingTitle('isha', name, style), day.isha);

  if (s.extras.fasts) {
    const reason = fastReason(addDays(ctx.date, 1));
    if (reason) {
      const startOfDay = instantAt(ctx.date, 0, 0, s.tz);
      out.push(
        makeEvent(ctx, 'fast', {
          allDay: true,
          start: startOfDay,
          end: instantAt(addDays(ctx.date, 1), 0, 0, s.tz),
          summary: `Sunnah fast tomorrow · ${reason}`,
          description: markerDescription(
            [
              `Tomorrow: ${reason}.`,
              'If you plan to fast, make your intention and remember suhoor.',
              'Hijri dates use the Umm al-Qura calendar. Local moon sighting may differ by a day.',
            ],
            site,
            s,
          ),
          busy: false,
          alarms: [],
        }),
      );
    }
  }
  return out;
}

export interface BuildEventsOptions {
  /** First local date (in the location's zone). */
  start: LocalDate;
  days: number;
  settings: LocatedSettings;
  site: SiteInfo;
  names?: NameEntry[];
}

/** Build every calendar event for a range of local dates. Pure and deterministic. */
export function buildEvents(opts: BuildEventsOptions): CalEvent[] {
  const names = opts.names ?? NAMES;
  const hash = locationHash(opts.settings);
  const out: CalEvent[] = [];
  for (let i = 0; i < opts.days; i++) {
    const date = addDays(opts.start, i);
    const day = computeDay(date, opts.settings);
    if (!day) continue; // never fail the whole feed for one bad day
    const name = nameForDate(date, names, opts.site.anchorDate);
    out.push(...eventsForDay({ date, day, name, s: opts.settings, site: opts.site, hash }));
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** The single event shown when a feed link is missing location data. */
export function incompleteEvent(date: LocalDate, site: SiteInfo): CalEvent {
  const start = new Date(Date.UTC(date.year, date.month - 1, date.day));
  return {
    uid: `incomplete-${toIsoDate(date)}@${site.domain}`,
    type: 'incomplete',
    date,
    start,
    end: new Date(start.getTime() + 86_400_000),
    allDay: true,
    summary: 'Your prayer calendar link is incomplete',
    description: `Your link is incomplete. Set it up again at ${site.siteUrl}`,
    url: site.siteUrl,
    visibility: 'PRIVATE',
    busy: false,
    alarms: [],
  };
}

/**
 * New tab: today's name, the next prayer with a countdown, and today's five.
 * Computed on the device with the same engine as the feed, so the times match
 * the calendar exactly. No network requests.
 */
import {
  LABELS,
  NAMES,
  buildEvents,
  encode,
  isObligatory,
  localDateOf,
  locationLabel,
  nameForDate,
  nextObligatory,
  toIsoDate,
  type TimedEvent,
} from '@aqimus/core';
import { SITE } from '../../../config/site.js';
import { extension } from './browser';
import { browserTz, loadSetup, saveSetup, type Setup } from './setup';
import './style.css';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const label = (e: TimedEvent) => LABELS[e.type as keyof typeof LABELS];

function countdown(to: Date, now: Date): string {
  const minutes = Math.max(0, Math.ceil((to.getTime() - now.getTime()) / 60_000));
  const h = Math.floor(minutes / 60);
  return h ? `in ${h} h ${minutes % 60} min` : `in ${minutes} min`;
}

function render(setup: Setup) {
  const { settings: s } = setup;
  const now = new Date();
  const today = localDateOf(now, s.tz);
  const time = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: s.tz,
  });
  // Today and tomorrow, so the next prayer after Isha is tomorrow's Fajr.
  const events = buildEvents({ start: today, days: 2, settings: s, site: SITE });
  const name = nameForDate(today, NAMES, SITE.anchorDate);

  $('arabic').textContent = name.arabic;
  $('name').textContent = name.transliteration;
  $('meaning').textContent = name.meaning;
  $('number').textContent = `Name ${name.number} of 99`;
  $<HTMLAnchorElement>('name-link').href = `${SITE.siteUrl}/names/${name.slug}`;

  const next = nextObligatory(events, now);
  $('next').textContent = next
    ? `${label(next)} at ${time.format(next.time.start)}, ${countdown(next.time.start, now)}`
    : '';

  const todays = events.filter(
    (e): e is TimedEvent => isObligatory(e) && toIsoDate(e.date) === toIsoDate(today),
  );
  $('times').replaceChildren(
    ...todays.map((e) => {
      const li = document.createElement('li');
      const at = document.createElement('span');
      at.textContent = time.format(e.time.start);
      li.classList.toggle('next', e === next);
      li.append(label(e), at);
      return li;
    }),
  );
  $('place').textContent = locationLabel(s);
  $<HTMLAnchorElement>('edit').href = `${SITE.siteUrl}/?${encode(s)}`;
}

/** A different browser timezone than at setup (and than the location's) suggests travel. */
function travelPrompt(setup: Setup) {
  const here = browserTz();
  const travelling = here !== setup.homeTz && here !== setup.settings.tz;
  $('travel').hidden = !travelling;
  if (!travelling) return;
  $<HTMLAnchorElement>('travel-go').href = `${SITE.siteUrl}/travel?${encode(setup.settings)}`;
  $('travel-dismiss').onclick = async () => {
    await saveSetup({ ...setup, homeTz: here });
    $('travel').hidden = true;
  };
}

const setup = await loadSetup();
$('setup').hidden = Boolean(setup);
$('today').hidden = !setup;
$('open-options').onclick = () => void extension().runtime.openOptionsPage();
if (setup) {
  render(setup);
  travelPrompt(setup);
  setInterval(() => render(setup), 15_000);
}

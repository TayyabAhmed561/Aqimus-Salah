import type { CalEvent, CalendarLinks, LocatedSettings, Preview } from '@aqimus/core';
import { describeAlarms, formatTime } from './format';

/** Render today's events into an <ol>, as the calendar will show them. */
export function renderEvents(list: HTMLOListElement, preview: Preview, tz: string): void {
  list.replaceChildren(...preview.events.map((e) => eventItem(e, tz)));
}

function eventItem(e: CalEvent, tz: string): HTMLLIElement {
  const li = document.createElement('li');
  const time = document.createElement('time');
  const body = document.createElement('div');
  const title = document.createElement('div');
  const meta = document.createElement('div');
  meta.className = 'muted small';

  if (e.time.kind === 'timed') {
    time.dateTime = e.time.start.toISOString();
    time.textContent = formatTime(e.time.start, tz);
    const minutes = Math.round((e.time.end.getTime() - e.time.start.getTime()) / 60_000);
    meta.textContent = `${minutes} min · ${describeAlarms(e.alarms)} · ${e.busy ? 'Busy' : 'Free'}`;
  } else {
    time.textContent = 'All day';
    meta.textContent = 'Note';
  }
  title.textContent = e.summary;
  body.append(title, meta);
  li.append(time, body);
  return li;
}

/** What someone else sees on a shared or work calendar (PLAN.md §8). */
export function coworkerView(s: LocatedSettings, example: string): string {
  if (s.vis === 'pub') return `Coworkers see the full title, e.g. “${example}”.`;
  return s.busy
    ? 'Coworkers see only “Busy”. Titles and descriptions stay private.'
    : 'Coworkers see nothing: the time shows as free, and details stay private.';
}

/** Point each `a[data-link="google|webcal|…"]` under `root` at its URL. */
export function fillLinks(root: ParentNode, links: CalendarLinks): void {
  for (const a of root.querySelectorAll<HTMLAnchorElement>('a[data-link]')) {
    a.href = links[a.dataset.link as keyof CalendarLinks];
    a.removeAttribute('aria-disabled');
  }
}

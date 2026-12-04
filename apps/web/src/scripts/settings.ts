/**
 * The settings screen: form ⇄ URL ⇄ core. Every change re-decodes the form,
 * re-renders today's preview with real times, and rebuilds the add links.
 */
import {
  METHODS,
  buildPreview,
  calendarLinks,
  decode,
  encode,
  isLocated,
  resolveMethod,
  suggestedAsr,
  unpinChoices,
  withCity,
  type City,
  type LocatedSettings,
  type Preview,
  type Settings,
} from '@aqimus/core';
import { SITE } from '../site';
import { initCityPicker } from './city-picker';
import { initJumuahTimes } from './jumuah-times';
import { rememberSettings } from './storage';
import { applyParams, readParams } from './form-params';
import { locateCity, locationErrorMessage } from './locate';
import { coworkerView, fillLinks, renderEvents } from './preview';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const form = $<HTMLFormElement>('settings');
const cityInput = $<HTMLInputElement>('city');
const status = $<HTMLParagraphElement>('location-status');
const methodLine = $<HTMLParagraphElement>('method-line');
const linkEls = document.querySelectorAll<HTMLAnchorElement>('a[data-link]');
const copyButton = $<HTMLButtonElement>('copy-link');

const regionName = new Intl.DisplayNames(['en'], { type: 'region' });

const jumuah = initJumuahTimes(form);

let current: Settings = decode('');
// Asr is suggested by country until the visitor picks it (or arrives with a link that has it).
let asrChosen = location.search.length > 1;

function setCity(city: City) {
  const moved = withCity(decode(readParams(form)), city);
  if (!asrChosen) moved.asr = suggestedAsr(city.cc);
  applyParams(form, new URLSearchParams(encode(moved)));
  cityInput.value = city.label;
  status.textContent = '';
  update();
}

function renderMethod(s: Settings) {
  methodLine.hidden = !isLocated(s);
  if (!isLocated(s)) return;
  const resolved = resolveMethod(s.method, s.cc);
  const recommended = resolved === resolveMethod('auto', s.cc);
  const why = recommended && s.cc ? ` (recommended for ${regionName.of(s.cc)})` : '';
  const method = METHODS[resolved].label;
  methodLine.replaceChildren(`Method: ${method}${why} · `);
  const change = document.createElement('a');
  change.href = '#advanced';
  change.textContent = 'Change';
  change.addEventListener('click', () => ($<HTMLDetailsElement>('advanced').open = true));
  methodLine.append(change);
}

/** No usable location yet: nothing to preview, nothing to add. */
function showEmpty() {
  $('preview-empty').hidden = false;
  $('preview-name').hidden = true;
  $('preview-body').hidden = true;
  copyButton.disabled = true;
  $('copy-status').textContent = '';
  for (const a of linkEls) {
    a.removeAttribute('href');
    a.setAttribute('aria-disabled', 'true');
  }
}

function showLocated(s: LocatedSettings, preview: Preview) {
  const { name } = preview;
  $('preview-empty').hidden = true;
  $('preview-name').hidden = false;
  $('preview-body').hidden = false;
  $('preview-arabic').textContent = name.arabic;
  $('preview-translit').textContent = name.transliteration;
  $('preview-meaning').textContent = name.meaning;
  $('preview-meta').textContent =
    `Name ${name.number} of 99 · ${preview.hijri.label} · ${preview.location}`;
  renderEvents($<HTMLOListElement>('preview-events'), preview, s.tz);
  $('preview-coworker').textContent = coworkerView(s, preview.events[0]?.summary ?? '');

  copyButton.disabled = false;
  fillLinks(document, calendarLinks(s, SITE));
  history.replaceState(null, '', `?${encode(s)}`);
}

function update() {
  current = decode(readParams(form));
  jumuah.sync(current);
  renderMethod(current);
  const preview = isLocated(current) ? buildPreview(current, new Date(), SITE) : null;
  if (isLocated(current) && preview) showLocated(current, preview);
  else showEmpty();
}

// Prefill from the link ("Edit my calendar settings" lands here), normalized by core.
// A calendar link has its method pinned; where that is still the automatic
// choice, show "Automatic" so it keeps following the city.
const prefill = unpinChoices(decode(location.search));
applyParams(form, new URLSearchParams(encode(prefill)));
cityInput.value = prefill.loc;

initCityPicker(cityInput, $<HTMLUListElement>('city-results'), setCity);
form.addEventListener('input', update);
for (const radio of form.querySelectorAll('input[name="asr"]')) {
  radio.addEventListener('change', () => (asrChosen = true));
}
form.addEventListener('change', update);

$('use-location').addEventListener('click', async () => {
  status.textContent = 'Finding you…';
  try {
    setCity(await locateCity());
  } catch (error) {
    status.textContent = locationErrorMessage(error);
  }
});

linkEls.forEach((a) =>
  a.addEventListener('click', () => {
    rememberSettings(encode(current));
    if (a.dataset.link === 'google') $('google-step').hidden = false;
  }),
);

copyButton.addEventListener('click', async () => {
  if (!isLocated(current)) return;
  rememberSettings(encode(current));
  const { feed } = calendarLinks(current, SITE);
  try {
    await navigator.clipboard.writeText(feed);
    $('copy-status').textContent =
      'Link copied. Paste it into your calendar app’s “subscribe” or “add from URL” option.';
  } catch {
    $('copy-status').textContent = feed;
  }
});

update();

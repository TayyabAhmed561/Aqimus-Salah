/**
 * /travel: the visitor's own settings (from the link, or the last one made in
 * this browser) moved to where they are now, as a "Travel" feed.
 */
import {
  buildPreview,
  calendarLinks,
  decode,
  unpinChoices,
  withCity,
  type City,
} from '@aqimus/core';
import { SITE } from '../site';
import { initCityPicker } from './city-picker';
import { recallSettings } from './storage';
import { locateCity, locationErrorMessage } from './locate';
import { fillLinks, renderEvents } from './preview';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = $<HTMLParagraphElement>('travel-status');
// Automatic choices follow the trip: the method recommended there, not at home.
const home = unpinChoices(decode(location.search.length > 1 ? location.search : recallSettings()));

function showTrip(city: City) {
  const trip = { ...withCity(home, city), travel: true };
  const preview = buildPreview(trip, new Date(), SITE);
  if (!preview) {
    status.textContent = 'Couldn’t work out prayer times for that place.';
    return;
  }
  status.textContent = '';
  $('travel-title').textContent = `Today in ${city.label}`;
  renderEvents($<HTMLOListElement>('travel-events'), preview, trip.tz);
  fillLinks($('travel-result'), calendarLinks(trip, SITE));
  $('travel-result').hidden = false;
}

initCityPicker(
  $<HTMLInputElement>('travel-city'),
  $<HTMLUListElement>('travel-city-results'),
  showTrip,
);

$('travel-locate').addEventListener('click', async () => {
  status.textContent = 'Finding you…';
  try {
    showTrip(await locateCity());
  } catch (error) {
    status.textContent = locationErrorMessage(error);
  }
});

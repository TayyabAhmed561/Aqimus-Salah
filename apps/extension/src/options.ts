import { METHODS, locationLabel, resolveMethod, type LocatedSettings } from '@aqimus/core';
import { SITE } from '../../../config/site.js';
import { browserTz, loadSetup, parseSetupLink, saveSetup } from './setup';
import './style.css';

const form = document.getElementById('setup-form') as HTMLFormElement;
const input = document.getElementById('link') as HTMLInputElement;
const status = document.getElementById('status') as HTMLParagraphElement;
(document.getElementById('site-link') as HTMLAnchorElement).href = SITE.siteUrl;

const describe = (s: LocatedSettings) =>
  `${locationLabel(s)} · ${METHODS[resolveMethod(s.method, s.cc)].label} · ` +
  `Asr: ${s.asr === 'han' ? 'Hanafi' : 'Standard'}`;

const current = await loadSetup();
if (current) status.textContent = `Set up for ${describe(current.settings)}.`;

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const settings = parseSetupLink(input.value);
  if (!settings) {
    status.textContent =
      'That link has no location in it. Copy the link from the settings page and try again.';
    return;
  }
  await saveSetup({ settings, homeTz: browserTz() });
  status.textContent = `Saved: ${describe(settings)}. Open a new tab to see it.`;
  input.value = '';
});

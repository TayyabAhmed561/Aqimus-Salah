/**
 * The extension's only state: the settings from the visitor's calendar link,
 * and the browser timezone at setup (to notice travel). Kept in sync storage.
 */
import { decode, encode, isLocated, type LocatedSettings } from '@aqimus/core';
import { extension } from './browser';

export interface Setup {
  settings: LocatedSettings;
  /** The browser's timezone when set up or last confirmed; a change suggests travel. */
  homeTz: string;
}

/**
 * Any link the site gives out works: the feed (https or webcal), the Google
 * or Outlook add links (which wrap the feed), the "Edit my calendar settings"
 * link, or a bare query string.
 */
export function parseSetupLink(text: string, depth = 0): LocatedSettings | null {
  const trimmed = text.trim();
  let params: URLSearchParams;
  try {
    params = new URL(trimmed.replace(/^webcal:/i, 'https:')).searchParams;
  } catch {
    params = new URLSearchParams(trimmed.replace(/^\?/, ''));
  }
  const wrapped = params.get('cid') ?? params.get('url');
  if (wrapped && depth < 2) return parseSetupLink(wrapped, depth + 1);
  const settings = decode(params);
  return isLocated(settings) ? settings : null;
}

export const browserTz = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

export async function loadSetup(): Promise<Setup | null> {
  const { settings, homeTz } = await extension().storage.sync.get(['settings', 'homeTz']);
  if (typeof settings !== 'string' || typeof homeTz !== 'string') return null;
  const decoded = decode(settings);
  return isLocated(decoded) ? { settings: decoded, homeTz } : null;
}

export function saveSetup(setup: Setup): Promise<void> {
  return extension().storage.sync.set({ settings: encode(setup.settings), homeTz: setup.homeTz });
}

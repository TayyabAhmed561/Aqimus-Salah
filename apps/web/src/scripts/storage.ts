/**
 * Remembers the last calendar link made in this browser, so /travel can reuse
 * its settings. Only ever stored locally; never required to work.
 */
const KEY = 'aqimus-salah:settings';

export function rememberSettings(query: string): void {
  try {
    localStorage.setItem(KEY, query);
  } catch {
    // private mode or storage blocked: nothing to remember
  }
}

export function recallSettings(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

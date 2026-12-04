/** The one place the web app reaches into the repo-level config. */
export { SITE } from '../../../config/site.js';

/**
 * A path on this site, under the base it is served from (on GitHub Pages,
 * /Aqimus-Salah). Every internal link goes through this.
 */
export function sitePath(path: `/${string}`): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}${path}`;
}

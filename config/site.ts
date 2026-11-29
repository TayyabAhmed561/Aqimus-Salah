/**
 * Site-wide configuration. Change the domain here once a real one is chosen.
 */
import type { SiteInfo } from '../packages/core/src/site.js';

const DOMAIN = 'example.org';

export const SITE: SiteInfo = {
  siteName: 'Aqimus Salah',
  domain: DOMAIN,
  siteUrl: `https://${DOMAIN}`,
  feedUrl: `https://feed.${DOMAIN}`,
  /**
   * Day 1 of the 99-name rotation (local date). Set to the public launch date so
   * that launch day = Name 1 (Ar-Raḥmān). PLACEHOLDER.
   */
  anchorDate: '2027-01-01',
  /** `compact` drops the ayah and "before you stand" lines if feeds grow too large. */
  descriptionMode: 'full',
  /** Subscription feed window, relative to "today" at the location. */
  feedDaysBehind: 2,
  feedDaysAhead: 180,
  /** Downloadable snapshot length. */
  downloadDays: 365,
};

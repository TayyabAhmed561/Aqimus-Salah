/**
 * Site-wide configuration. Change the domain here once a real one is chosen.
 */
export const SITE_NAME = 'Aqimus Salah';
export const DOMAIN = 'example.org';
export const SITE_URL = `https://${DOMAIN}`;
export const FEED_HOST = `feed.${DOMAIN}`;

/**
 * Day 1 of the 99-name rotation (local date, ISO yyyy-mm-dd). Set to the public
 * launch date so that launch day = Name 1 (Ar-Raḥmān). PLACEHOLDER.
 */
export const ANCHOR_DATE = '2027-01-01';

/** Subscription feed window, relative to "today" at the location. */
export const FEED_DAYS_BEHIND = 2;
export const FEED_DAYS_AHEAD = 180;

/** Downloadable snapshot length. */
export const DOWNLOAD_DAYS = 365;

export type DescriptionMode = 'full' | 'compact';
export const DESCRIPTION_MODE: DescriptionMode = 'full';

export const siteConfig = {
  siteName: SITE_NAME,
  domain: DOMAIN,
  siteUrl: SITE_URL,
  anchorDate: ANCHOR_DATE,
  descriptionMode: DESCRIPTION_MODE,
} as const;

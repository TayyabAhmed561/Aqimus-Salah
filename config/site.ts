/**
 * Site-wide configuration: the one place the addresses live.
 */
import type { SiteInfo } from '../packages/core/src/site.js';

export const SITE: SiteInfo = {
  siteName: 'Aqimus Salah',
  /**
   * The right-hand side of every event UID. It only has to be unique, never
   * resolve, and it must NEVER change once people subscribe: new UIDs mean
   * duplicate events in every subscriber's calendar. Keep it even if the
   * site moves to a domain of its own.
   */
  uidDomain: 'tayyabahmed561.github.io',
  /** GitHub Pages. The path becomes Astro's `base` (apps/web/astro.config.mjs). */
  siteUrl: 'https://tayyabahmed561.github.io/Aqimus-Salah',
  /**
   * The Cloudflare Worker on its free workers.dev address:
   * https://<worker name>.<account subdomain>.workers.dev. The worker name is
   * set in apps/feed/wrangler.toml; the account subdomain is chosen when the
   * Cloudflare account is created. PLACEHOLDER until then. Like the UID
   * domain, it is permanent once people subscribe.
   */
  feedUrl: 'https://feed.aqimus-salah.workers.dev',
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

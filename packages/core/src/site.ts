export type DescriptionMode = 'full' | 'compact';

/** Everything core needs to know about the deployment. Passed in, never imported. */
export interface SiteInfo {
  siteName: string;
  siteUrl: string;
  /** Origin of the feed Worker, e.g. https://feed.example.org */
  feedUrl: string;
  /** Right-hand side of event UIDs. Never changes once people subscribe. */
  uidDomain: string;
  /** ISO date that is Name 1 of 99. */
  anchorDate: string;
  descriptionMode: DescriptionMode;
  feedDaysBehind: number;
  feedDaysAhead: number;
  downloadDays: number;
}

import type { Reviewable } from '@aqimus/core';

/**
 * The one publishing rule for the site (PLAN.md §10): only reviewed content is
 * shown. A preview build for the reviewing scholar sets PUBLIC_SHOW_DRAFTS=1
 * to see drafts in place, each marked as a draft.
 */
export const SHOW_DRAFTS = import.meta.env.PUBLIC_SHOW_DRAFTS === '1';

export const isPublished = (entry: Reviewable): boolean =>
  entry.reviewStatus === 'reviewed' || SHOW_DRAFTS;

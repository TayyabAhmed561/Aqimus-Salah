import namesJson from '../../../content/names.json';
import methodDefaultsJson from '../../../content/method-defaults.json';
import adhkarJson from '../../../content/adhkar-after-salah.json';
import salahStepsJson from '../../../content/salah-steps.json';
import fridayJson from '../../../content/friday.json';
import type { ConcreteMethodId } from './settings.js';

export type ReviewStatus = 'draft' | 'reviewed';

/** Anything shown to users carries its review state (PLAN.md §10). */
export interface Reviewable {
  reviewStatus: ReviewStatus;
  reviewedBy: string | null;
}

export interface Source {
  type: 'quran' | 'hadith' | 'other';
  /** "2:255" for Qur'an, the hadith number, or "TODO: needs source". */
  ref: string;
  collection?: string;
  grading?: string;
  grader?: string;
}

export interface Ayah {
  ref: string;
  surah: string;
  arabic: string;
  translation: string;
  translationSource: string;
}

export interface NameEntry extends Reviewable {
  number: number;
  slug: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  meaningLong: string;
  ayah: Ayah | null;
  beforeYouStand: string;
  reflection: string;
  dua: { arabic: string; transliteration: string; translation: string; source: string };
  action: string;
  sources: Source[];
  translations: Record<string, unknown>;
}

/**
 * One dhikr, duʿāʾ, recitation or practice. Shared by the adhkār, salah-steps
 * and Friday content so every page renders and validates them the same way.
 */
export interface ContentItem extends Reviewable {
  id: string;
  title: string;
  /** Empty when it is Qur'an text not yet taken from Tanzil, or a practice with nothing to say. */
  arabic: string;
  transliteration: string;
  translation: string;
  /** Required whenever `translation` is Qur'an (a licensed translation, §10.5). */
  translationSource: string;
  /** How many times; null when not counted. */
  count: number | null;
  /** Plain-language explanation, e.g. where madhabs differ. */
  note: string;
  sources: Source[];
}

export interface SalahStep extends ContentItem {
  /** Standing, bowing, prostrating, sitting… */
  position: string;
  /** Recitation audio file under public/audio, or null until recorded. */
  audio: string | null;
}

export interface MethodDefaults {
  fallback: ConcreteMethodId;
  byCountry: Record<string, ConcreteMethodId>;
  /** Countries where the settings screen preselects Hanafi Asr. */
  hanafiAsr: string[];
}

// JSON imports are validated by scripts/validate-content.ts in CI, which is what makes these casts safe.
export const NAMES = namesJson as NameEntry[];
export const METHOD_DEFAULTS = methodDefaultsJson as MethodDefaults;
export const ADHKAR = adhkarJson as ContentItem[];
export const SALAH_STEPS = salahStepsJson as SalahStep[];
export const FRIDAY = fridayJson as ContentItem[];

/** Length budget so a full event description stays under ~900 characters (§7.3). */
export const CONTENT_LIMITS = {
  ayahTranslation: 160,
  beforeYouStand: 140,
} as const;

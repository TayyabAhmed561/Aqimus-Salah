import namesJson from '../../../content/names.json';
import methodDefaultsJson from '../../../content/method-defaults.json';
import type { ConcreteMethodId } from './settings.js';

export type ReviewStatus = 'draft' | 'reviewed';

export interface Source {
  type: 'quran' | 'hadith' | 'other';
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

export interface NameEntry {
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
  reviewStatus: ReviewStatus;
  reviewedBy: string | null;
  translations: Record<string, unknown>;
}

export interface MethodDefaults {
  fallback: ConcreteMethodId;
  byCountry: Record<string, ConcreteMethodId>;
}

export const NAMES = namesJson as NameEntry[];
export const METHOD_DEFAULTS = methodDefaultsJson as MethodDefaults;

/** Length budget so a full event description stays under ~900 characters (§7.3). */
export const CONTENT_LIMITS = {
  ayahTranslation: 160,
  beforeYouStand: 140,
} as const;

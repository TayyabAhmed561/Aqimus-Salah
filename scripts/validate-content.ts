/**
 * Validates content/ against the schema in PLAN.md §10. Errors fail CI;
 * draft entries are listed as warnings.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONTENT_LIMITS, METHOD_IDS, type NameEntry } from '../packages/core/src/index.js';

const root = fileURLToPath(new URL('../content/', import.meta.url));
const errors: string[] = [];
const warnings: string[] = [];

function load<T>(file: string): T | null {
  try {
    return JSON.parse(readFileSync(root + file, 'utf8')) as T;
  } catch (e) {
    errors.push(`${file}: cannot parse (${(e as Error).message})`);
    return null;
  }
}

const nonEmpty = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
const ARABIC = /[؀-ۿ]/;
const QURAN_REF = /^\d{1,3}:\d{1,3}(-\d{1,3})?$/;

// ── names.json ──────────────────────────────────────────────────────────────
const names = load<NameEntry[]>('names.json');
if (names) {
  if (names.length !== 99) errors.push(`names.json: expected 99 entries, found ${names.length}`);
  const numbers = new Set<number>();
  const slugs = new Set<string>();
  const drafts: number[] = [];

  names.forEach((n, i) => {
    const at = `names.json #${n.number ?? `[${i}]`}`;
    if (n.number !== i + 1)
      errors.push(`${at}: number should be ${i + 1} (entries must be in order)`);
    if (numbers.has(n.number)) errors.push(`${at}: duplicate number`);
    numbers.add(n.number);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(n.slug ?? ''))
      errors.push(`${at}: invalid slug "${n.slug}"`);
    if (slugs.has(n.slug)) errors.push(`${at}: duplicate slug "${n.slug}"`);
    slugs.add(n.slug);
    for (const f of ['arabic', 'transliteration', 'meaning'] as const) {
      if (!nonEmpty(n[f])) errors.push(`${at}: missing ${f}`);
    }
    if (nonEmpty(n.arabic) && !ARABIC.test(n.arabic))
      errors.push(`${at}: arabic has no Arabic text`);
    for (const f of ['meaningLong', 'beforeYouStand', 'reflection', 'action'] as const) {
      if (typeof n[f] !== 'string') errors.push(`${at}: ${f} must be a string`);
    }
    if (!Array.isArray(n.sources)) errors.push(`${at}: sources must be an array`);
    if (n.reviewStatus !== 'draft' && n.reviewStatus !== 'reviewed') {
      errors.push(`${at}: reviewStatus must be "draft" or "reviewed"`);
    }
    if (n.ayah !== null && n.ayah !== undefined) {
      if (!QURAN_REF.test(n.ayah.ref ?? '')) errors.push(`${at}: ayah.ref must look like "7:156"`);
      if (!nonEmpty(n.ayah.surah)) errors.push(`${at}: ayah.surah missing`);
      if (nonEmpty(n.ayah.translation) && !nonEmpty(n.ayah.translationSource)) {
        errors.push(`${at}: ayah.translation needs a translationSource`);
      }
    }
    for (const s of n.sources ?? []) {
      if (s.type === 'quran' && !QURAN_REF.test(s.ref))
        errors.push(`${at}: bad Qur'an source ref "${s.ref}"`);
      if (s.type === 'hadith' && (!s.collection || !s.grading || !s.grader)) {
        errors.push(`${at}: hadith sources need collection, grading and a named grader`);
      }
    }
    const text = JSON.stringify(n);
    if (n.reviewStatus === 'reviewed') {
      if (!nonEmpty(n.reviewedBy)) errors.push(`${at}: reviewed entries need reviewedBy`);
      if (text.includes('TODO')) errors.push(`${at}: reviewed entry still contains TODO`);
      if (n.sources.length === 0) errors.push(`${at}: reviewed entries need at least one source`);
      if ((n.ayah?.translation ?? '').length > CONTENT_LIMITS.ayahTranslation) {
        errors.push(`${at}: ayah.translation over ${CONTENT_LIMITS.ayahTranslation} chars`);
      }
      if (n.beforeYouStand.length > CONTENT_LIMITS.beforeYouStand) {
        errors.push(`${at}: beforeYouStand over ${CONTENT_LIMITS.beforeYouStand} chars`);
      }
    } else {
      drafts.push(n.number);
    }
  });

  if (drafts.length) {
    warnings.push(
      `names.json: ${drafts.length} of ${names.length} entries are draft (feeds show only name, ` +
        `meaning and number for these): ${compactRanges(drafts)}`,
    );
  }
}

// ── method-defaults.json ───────────────────────────────────────────────────
const md = load<{ fallback: string; byCountry: Record<string, string> }>('method-defaults.json');
if (md) {
  const valid = (m: string) => m !== 'auto' && (METHOD_IDS as readonly string[]).includes(m);
  if (!valid(md.fallback)) errors.push(`method-defaults.json: invalid fallback "${md.fallback}"`);
  for (const [cc, m] of Object.entries(md.byCountry ?? {})) {
    if (!/^[A-Z]{2}$/.test(cc)) errors.push(`method-defaults.json: bad country code "${cc}"`);
    if (!valid(m)) errors.push(`method-defaults.json: ${cc} has invalid method "${m}"`);
  }
}

// ── other content files (structure only for now) ───────────────────────────
for (const f of ['adhkar-after-salah.json', 'salah-steps.json']) {
  const v = load<unknown[]>(f);
  if (v && !Array.isArray(v)) errors.push(`${f}: must be an array`);
  if (Array.isArray(v) && v.length === 0) warnings.push(`${f}: empty (Phase 4)`);
}
load<unknown>('friday.json');

function compactRanges(nums: number[]): string {
  const out: string[] = [];
  let start = nums[0]!;
  let prev = start;
  for (const n of [...nums.slice(1), NaN]) {
    if (n === prev + 1) {
      prev = n;
      continue;
    }
    out.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = prev = n;
  }
  return out.join(', ');
}

for (const w of warnings) console.warn(`warning: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
if (errors.length) {
  console.error(`\n${errors.length} content error(s).`);
  process.exit(1);
}
console.log(`content OK (${warnings.length} warning(s))`);

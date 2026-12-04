# Scholarly review

Aqimus Salah shows religious content to people in their calendars and on the website. Nothing
beyond a name of Allah, its meaning and its number is shown until a qualified scholar has
reviewed it. This page is the checklist for that review.

## How it works

- Every entry in `content/` has `reviewStatus`: `"draft"` or `"reviewed"`, and `reviewedBy`.
- **Draft entries are never shown publicly.** Calendars show only the name, meaning and number;
  the website shows a "being prepared" note.
- Anything unverified says `TODO`. A reviewed entry may not contain `TODO`, and CI rejects it.
- To see every draft in place on the website, build a preview for the reviewer:

  ```sh
  pnpm --filter @aqimus/web preview:drafts   # http://localhost:4321
  ```

  Each draft is marked "Draft: not yet reviewed".

## What to review

| File                              | What it is                                                                                                                        | Shown where                                  |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `content/names.json`              | The 99 names: Arabic, transliteration, meaning, and later an ayah, a "before you stand" line, a reflection, a duʿāʾ and an action | Every prayer title and description; `/names` |
| `content/adhkar-after-salah.json` | The remembrance after the obligatory prayers                                                                                      | `/adhkar`                                    |
| `content/salah-steps.json`        | Step-by-step salah for new Muslims                                                                                                | `/learn-salah`                               |
| `content/friday.json`             | Friday sunnah                                                                                                                     | `/friday`                                    |

### For every entry

- [ ] Arabic text is correct, including the diacritics.
- [ ] Transliteration and translation are accurate and not misleading.
- [ ] Each hadith source gives the collection, the number, and a grading **with the named grader**.
- [ ] Qur'an text is verbatim from Tanzil; Qur'an translations come from a translation whose
      license allows reuse (and `translationSource` names it).
- [ ] No virtue, reward or number is claimed without a verified source.
- [ ] Where madhabs differ, the entry says so rather than choosing silently.
- [ ] Counts (×3, ×33, …) are right.

Then the maintainer sets `"reviewStatus": "reviewed"` and `"reviewedBy": "<name>"` and runs
`pnpm validate:content`.

## Decisions waiting for a scholar

- **Order of the 99 names.** We use the commonly circulated order beginning with Ar-Raḥmān,
  including Al-Aḥad. Please confirm the list and order.
- **Names in calendar titles.** Every name appears on its own day, e.g. "Asr · Meeting with
  Aḍ-Ḍārr (The Bringer of Harm)". Many scholars say some names (such as Aḍ-Ḍārr and An-Nāfiʿ)
  should be mentioned together. Should paired names share a day, or be worded differently?
- **Meanings.** The English meanings are draft renderings and need review.
- **Al-Muqaddim and Al-Muʾakhkhir (71, 72).** Proposed gentler wording, replacing "The Expediter"
  and "The Delayer": **"The One Who Brings Forward"** and **"The One Who Puts Back"**. "The
  Delayer" can read as if Allah delays people from good, when the name is about Him placing
  everything, earlier or later, where His wisdom puts it. Please confirm or suggest better
  wording, and say whether the two names should be shown together on one day (see the paired-names
  question above).
- **Other harsh-sounding meanings in a calendar title.** These may read badly in a meeting
  reminder and may deserve the same treatment: Al-Khāfiḍ "The Abaser" (22), Al-Mudhill "The
  Humiliator" (25), Al-Mumīt "The Bringer of Death" (61), Al-Muntaqim "The Avenger" (81),
  Aḍ-Ḍārr "The Bringer of Harm" (91). Not changed yet.
- **Sunnah-fast reminders** (`packages/core/src/hijri.ts`). No reminder is created for Ramadan,
  Eid al-Fitr, 10 Dhul-Ḥijjah or the days of tashrīq (11–13 Dhul-Ḥijjah). Is this list right?
- **The note on `/names`** about the Tirmidhī narration and the listing.
- **Jaʿfarī method parameters** (Fajr 16°, Isha 14°, Maghrib 4°), if a Jaʿfarī reviewer is
  available.

## Credit

Reviewers are credited on `/about`, with their agreement.

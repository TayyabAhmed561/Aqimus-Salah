# Aqimus Salah (Project Plan)

> **For Claude Code:** This file is the source of truth for the project. Read it fully before writing code. Build in the phase order in [§14](#14-build-phases-and-acceptance-criteria). After each phase, run the tests and check that phase's acceptance criteria before moving on. When something here is marked **VERIFY**, confirm it against current documentation or by testing. Don't assume. Never invent religious content, hadith references or gradings (see [§10](#10-religious-content-rules-strict)).

**Project name: Aqimus Salah** (أَقِيمُوا الصَّلَاة, "[all of you,] establish the prayer" — Qur'an 2:43 and elsewhere). Repo placeholder: `aqimus-salah`. Domain placeholder: `example.org`. Rename the domain in one place (`config/site.ts`) once a real one is chosen.

The project name and the in-calendar phrase are deliberately different things: **Aqimus Salah** is the name of the project and its command to the user ("establish the prayer"); **"Meeting with your Rabb / Meeting with {Name of Allah}"** is the wording used inside the calendar event titles themselves (§7.2). Don't collapse the two — the command is what the project is called, the meeting framing is how each event is written.

---

## 1. Vision

People treat work meetings as unmissable. They get reminders 30 and 10 minutes ahead, they show up on time, and they don't want to keep the boss waiting. Salah is a meeting with **the Lord of the worlds**, yet it's the one people most often delay or miss.

This project puts each of the five daily prayers into the user's own calendar as a **meeting**, with reminders 30 and 10 minutes before. Each day's meetings are titled with one of the **99 Names of Allah**, so the user knows *who* they're about to meet and learns a new name every day:

> **Dhuhr · Meeting with Ar-Raḥmān (The Most Merciful)**

The event description adds an ayah, a short reminder before standing to pray, and an invitation to sit for two minutes after salām, with a link to a short reflection on that day's name.

### Principles
1. **The calendar reminder is the product.** Everything else (website extras, extension) is secondary and must never add friction to the main flow: *pick location → pick Asr → add to calendar*.
2. **Free, open source, no accounts, no tracking, no ads, no subscription.**
3. **Works in every major calendar app** through standard iCalendar (`.ics`) subscription feeds.
4. **Accurate anywhere in the world**, including DST, high latitudes and southern-hemisphere seasons.
5. **Respects differences between madhabs and calculation methods.** The user chooses; we don't impose.
6. **Religious content is sourced and reviewed by a qualified scholar** before it goes live.

---

## 2. What users get (product scope)

### In scope
- **Calendar subscription feed** for any location, in any app that supports `.ics` (Google, Apple, Outlook, Proton, Fastmail, Thunderbird and others).
- **Downloadable `.ics` file** as a fallback (a fixed 12-month snapshot that doesn't auto-update).
- **Five daily prayers**, each a 15-minute event (adjustable from 10 to 20) with reminders at 30 and 10 minutes before.
- **A daily name of Allah in every prayer title (always on, not optional).** The name changes once a day, and all five prayers that day share it. Names are numbered "Name N of 99".
- **Optional extras** the user can toggle: Jumuʿah, Shurūq, Ishrāq/Ḍuḥā, Tahajjud, Ramadan, Sunnah fasts and Friday prep.
- **Privacy options**: Private (default) or Public.
- **Website** with the settings screen, setup guides, a page for each name, adhkār after salah, learn-the-salah, a Friday page, a travel page and a "What's new" page.
- **Browser new-tab extension** (later phase).
- **Slack/Teams status guide** (documentation only).

### Out of scope (decided)
- No mobile app.
- No shareable daily image.
- No accounts and no server-side storage of user data.
- Masjid timetable integration only later, if a proper partnership comes up (see [§15](#15-future--maybe)).

---

## 3. Architecture overview

```
┌──────────────────────────┐       ┌──────────────────────────────┐
│  apps/web (static site)  │       │  apps/feed (Cloudflare Worker)│
│  Astro + TS              │       │  GET /feed.ics?...            │
│  - settings screen ──────┼──────▶│  - parse + validate params    │
│  - names / adhkar pages  │ link  │  - compute times (core)       │
│  - setup guides          │       │  - build ICS (core)           │
└────────────┬─────────────┘       │  - edge cache                 │
             │                     └──────────────┬───────────────┘
             │ imports                            │ imports
             ▼                                    ▼
      ┌───────────────────────────────────────────────────┐
      │ packages/core (pure TypeScript, no I/O)           │
      │ - settings schema + URL encode/decode             │
      │ - prayer time calculation (adhan-js wrapper)      │
      │ - name-of-the-day rotation                        │
      │ - event builder (titles, descriptions, alarms)    │
      │ - ICS serializer                                  │
      └───────────────────────┬───────────────────────────┘
                              │ reads
                              ▼
      ┌───────────────────────────────────────────────────┐
      │ content/ (JSON + Markdown, single source of truth) │
      │ names.json · adhkar.json · salah-steps.json · ...  │
      └───────────────────────────────────────────────────┘
```

**Key idea:** `packages/core` is pure and deterministic, and it's shared by the feed, the website preview and the browser extension. Editing `content/` or `core` updates everything at once.

### Tech stack
| Concern | Choice | Notes |
|---|---|---|
| Language | TypeScript (strict) | |
| Monorepo | pnpm workspaces | |
| Prayer times | [`adhan`](https://github.com/batoulapps/adhan-js) (adhan-js) | MIT. Supports methods, madhab, high-latitude rules and sunnah times. **VERIFY** the current API. |
| Dates/timezones | `luxon` | IANA zones, DST checks (`isInDST`), local-date math |
| ICS output | `ical-generator` (or a small hand-written serializer) | Must support VALARM, CLASS, TRANSP and line folding. **VERIFY** it runs on Cloudflare Workers. If not, write a minimal RFC 5545 serializer in `core`. |
| Hijri dates | `Intl.DateTimeFormat` with `-u-ca-islamic-umalqura` | For Ramadan and white days. No dependency needed. |

> **Verified (2026-11-29, Phase 1):**
> - **adhan 4.4.6**: the API matches this plan. It has `CalculationMethod.{MuslimWorldLeague, Egyptian, Karachi, UmmAlQura, Dubai, MoonsightingCommittee, NorthAmerica, Kuwait, Qatar, Singapore, Tehran, Turkey, Other}`, `Madhab.{Shafi,Hanafi}`, `HighLatitudeRule`, `Shafaq`, `SunnahTimes`, `PolarCircleResolution` and `CalculationParameters(method, fajrAngle, ishaAngle, ishaInterval, maghribAngle)`. **Gotcha:** `PrayerTimes` reads the *runtime-local* Y/M/D of the `Date` passed in and computes the solar day for that date. `core/times.ts` therefore builds the date with the local constructor, and it re-picks the adhan date when Dhuhr lands on a neighbouring local date. Without that fix, Apia (UTC+13) is off by one day. Tests pass with the server running in UTC, Pacific/Kiritimati, America/Los_Angeles and Asia/Kathmandu.
> - **ICS**: I wrote a minimal RFC 5545 serializer (`core/ics.ts`) instead of using `ical-generator`. It has no runtime dependency, so it runs on Workers by construction. It covers VALARM, CLASS, TRANSP, UTF-8-safe 75-octet folding, escaping and CRLF. Its output round-trips through `node-ical` in the tests.
> - **Accuracy spot check**: Toronto (ISNA, Standard and Hanafi, 2027-03-14 and 2027-06-21) and Riyadh (Umm al-Qura, 2027-06-21) match the independent AlAdhan API within 0–2 min. The reference values are kept in `test/times.test.ts`.
> - **Hijri**: `Intl` Umm al-Qura works in Node 22 (Ramadan 1448 = 2027-02-08 → 03-08). **Verified (Phase 2):** `workerd` 1.20261104 (the Workers runtime, run locally with `wrangler dev`) gives the same Umm al-Qura dates as Node, and Ramadan 1448 is detected in a feed served by the Worker.
| Feed hosting | Cloudflare Workers (free tier) | Edge cache via the Cache API |
| Website | Astro (static) on Cloudflare Pages or GitHub Pages | Small client-side islands for the settings screen |
| City search | GeoNames `cities15000` (CC BY 4.0), pre-processed into a compact JSON index | Includes IANA timezone per city. Searched client-side, so no geocoding API and no location data leaves the browser. |
| Tests | Vitest | |
| Lint/format | ESLint + Prettier | |
| CI | GitHub Actions | Lint, test, build, and check content validity |

---

## 4. Repository structure

```
aqimus-salah/
├─ PLAN.md                     ← this file
├─ README.md
├─ LICENSE                     ← MIT (code)
├─ CONTENT_LICENSE.md          ← CC BY 4.0 (our written content) + third-party attributions
├─ config/
│  └─ site.ts                  ← name, domain, anchor date, feed window, URLs
├─ content/
│  ├─ names.json               ← 99 names (schema in §9)
│  ├─ adhkar-after-salah.json
│  ├─ salah-steps.json         ← learn-the-salah steps + du'as
│  ├─ friday.json
│  ├─ method-defaults.json     ← country → default calculation method
│  └─ changelog.md             ← drives the "What's new" page
├─ data/
│  ├─ raw/                     ← downloaded GeoNames (gitignored)
│  └─ cities.min.json          ← generated search index
├─ scripts/
│  ├─ build-cities.ts          ← GeoNames → cities.min.json
│  ├─ validate-content.ts      ← schema + review-status checks
│  └─ gen-sample-ics.ts        ← writes sample feeds for manual testing
├─ packages/
│  └─ core/
│     ├─ src/
│     │  ├─ settings.ts        ← Settings type, defaults, encode/decode, validation
│     │  ├─ methods.ts         ← method mapping, Asr, Isha twilight, high-latitude rules
│     │  ├─ times.ts           ← computeDay(date, settings) → PrayerDay
│     │  ├─ names.ts           ← nameForDate(localDate) → Name
│     │  ├─ hijri.ts           ← isRamadan, isWhiteDay, hijriParts
│     │  ├─ events.ts          ← buildEvents(range, settings) → CalEvent[]
│     │  ├─ text.ts            ← titles + description templates
│     │  └─ ics.ts             ← serialize(CalEvent[], calMeta) → string
│     └─ test/
├─ apps/
│  ├─ feed/                    ← Cloudflare Worker
│  ├─ web/                     ← Astro site
│  └─ extension/               ← MV3 new-tab extension (Phase 5)
└─ .github/workflows/ci.yml
```

---

## 5. Prayer time calculation

### 5.1 How DST is handled (important)
Prayer times follow the sun, not the clock. For each **local calendar date** at the location:
1. Compute the prayer moments with adhan-js using the location's coordinates. adhan returns absolute `Date` instants.
2. Write events to ICS as **UTC instants** (`DTSTART:20270314T170600Z`).
3. The user's calendar app converts them to local time, applying DST automatically.

This handles DST changes, the seasonal drift of a minute or two a day, and southern-hemisphere DST without special cases. The only places local timezone logic is needed:
- deciding which local date an event belongs to (for the name rotation and Friday detection),
- the Jumuʿah summer/winter time (a fixed *clock* time, so it must be built in the location's zone with Luxon, then converted to UTC),
- formatting times on the website and in the extension.

> Iterate over dates in the **location's** timezone (`DateTime.fromObject({...}, { zone: settings.tz })`), not the server's timezone. Workers run in UTC.

### 5.2 Settings that affect times
| Setting | Values | Default |
|---|---|---|
| `method` | `auto`, `isna`, `mwl`, `umm_al_qura`, `egyptian`, `karachi`, `dubai`, `qatar`, `kuwait`, `singapore`, `jakim`, `turkey`, `france15`, `uoif`, `tehran`, `moonsighting`, `jafari` | `auto` (by country, see 5.3) |
| `asr` | `standard` (Shāfiʿī/Mālikī/Ḥanbalī: shadow = 1× object) · `hanafi` (shadow = 2× object) | `standard` |
| `isha` | `standard` · `later` (white twilight / *shafaq abyaḍ*) | `standard` |
| `hlr` (high-latitude rule) | `auto`, `middle_of_night`, `seventh_of_night`, `twilight_angle` | `auto` (adhan's `HighLatitudeRule.recommended()` when latitude > 48°, else none). **VERIFY** the function name. |
| `adj` | per-prayer minute offsets for fajr, sunrise, dhuhr, asr, maghrib, isha | all `0`, range −30…+30 |

Implementation notes:
- `jafari`: adhan may not ship a "Jafari" preset. Build custom params from `Other`: Fajr 16°, Isha 14°, Maghrib 4° below the horizon. **VERIFY** that adhan supports a Maghrib angle (the Tehran method uses one) and check these values against a published Jaʿfarī timetable.
- `isha: later`: with `moonsighting`, use adhan's shafaq option (`abyad`). With other methods, raise the Isha angle to 18° if it's lower. **VERIFY** the adhan API for shafaq.
- Asr maps to `Madhab.Shafi` or `Madhab.Hanafi` in adhan.

> **Verified (Phase 1):**
> - `HighLatitudeRule.recommended(coords)` exists. It returns `SeventhOfTheNight` when latitude > 48, otherwise `MiddleOfTheNight`. adhan has no "none" option: `MiddleOfTheNight` is its default and acts only as a safety bound, so it makes no difference at low latitudes. `recommended()` only checks northern latitudes, so core passes `|lat|`. `PolarCircleResolution.AqrabBalad` is also set, so places inside the polar circles (e.g. Tromsø at midsummer) still get times.
> - `maghribAngle` is supported (Tehran uses 4.5°). `jafari` = `new CalculationParameters('Other', 16, 14, 0, 4)`. Compared with al-Khoei London (December 2026): see §5.3.
> - `isha: later`: `params.shafaq = Shafaq.Abyad`, which adhan applies **only** to `MoonsightingCommittee`. Other angle-based methods have the Isha angle raised to 18°. Interval-based methods (Umm al-Qura, Qatar) are left unchanged.

### 5.3 Default method by country (`content/method-defaults.json`)
Starting point. These are editable data, not code. Links pin the resolved method (§9.1), so changing a default here only affects new subscriptions.

| Countries | Default | Evidence (checked December 2026) |
|---|---|---|
| CA, US | `isna` (15°/15°) | ADAMS Center, Virginia: all six times within 2 min. No Canadian timetable could be read (ISNA Canada refused the fetch). |
| GB, IE | `moonsighting` | London Unified Prayer Timetable (East London Mosque and others): within 3 min in June and December, 8 min in March. The 18°/17° methods put June Fajr an hour later. Ireland not confirmed. |
| FR | `france15` (15°/15°) | Grande Mosquée de Paris, December 2026: within 0–6 min all month. 18° (the angle apps attribute to it) is 15–25 min off; UOIF's 12° (offered as `uoif`) is 14–23 min off. |
| DE | `turkey` (Diyanet) | DITIB mosques follow Diyanet, which publishes times for German towns. Giessen: within 2 min in winter and spring, Isha 6–8 min later. Summer differs (see below). |
| MY | `jakim` (Subuh 18°, Isyak 18°) | Malaysia moved Subuh from 20° to 18° in 2019 (JAKIM-led study). JAKIM e-Solat, Kuala Lumpur: within 2 min. The 20° `singapore` method was 11 min early. |
| SA | `umm_al_qura` | Verified in Phase 1. |
| AE | `dubai` | Not confirmed: the Awqaf and IACAD pages couldn't be read. |
| QA, KW, EG, IR | `qatar`, `kuwait`, `egyptian`, `tehran` | National presets; not re-checked. |
| PK, IN, BD, AF | `karachi` | Not re-checked (Pakistan Meteorological Department was down). |
| TR | `turkey` | Diyanet; its Asr is the standard (first-shadow) Asr, confirmed by the Giessen times. |
| SG, BN, ID | `singapore` (20°/18°) | Indonesia's Kemenag still uses 20°; not re-checked. |
| everything else | `mwl` | Includes NL, BE, the Nordics, AU and NZ, where no published method could be confirmed (see below). |

**Hanafi Asr** is preselected on the settings screen for PK, IN, BD and AF (`hanafiAsr` in the same file). The choice stays visible as step 2, and a link always carries the Asr actually chosen.

**Not confirmed** (kept on `mwl`, worth asking local mosques): Netherlands and Belgium (no published method found; Mawaqit mosques each choose their own), Norway (Islamsk Råd Norge says its common timetable is still being developed; its Oslo times for 4 Dec 2026 match no standard method: Fajr 06:32, Isha 17:32, and its Asr looks Hanafi), Sweden and Denmark (pages unreadable), Australia and New Zealand (no stated method found).

**High latitudes in summer (open decision).** Above 48° the automatic rule is "seventh of the night", and adhan applies it as a limit even on days when the true 18°/17° time exists. Against Diyanet's Giessen (50.6°N) times: on 1 May Diyanet has Fajr 03:56 and Isha 22:37; true 18°/17° gives 03:38/22:59; seventh of the night gives 04:41/22:05. On 21 June: Diyanet 03:36/23:08, seventh 04:08/22:46, twilight-angle rule 02:57/23:49. So in summer our Isha is up to ~30 min *earlier* and Fajr up to ~45 min *later* than Diyanet's. That's the riskier direction for Isha's validity and for fasting. The twilight-angle rule errs the other way by a similar amount, and no published method reproduces Diyanet's summer times. Diyanet and the European Council for Fatwa (Istanbul congress, September 2021) set 18°/17° and say missing times are "estimated", without publishing the formula. The UK is unaffected, because `moonsighting` has its own seasonal rule and matches London's timetable in June. **Decide before launch**, because links pin the rule.

**Jaʿfarī** (16° / 14° / Maghrib 4°): compared with the al-Khoei Foundation's London times for 4 Dec 2026, Fajr is 7 min earlier and Maghrib 10 min later (al-Khoei: Maghrib = sunset + 15 min). Both differences are on the cautious side. No timetable stating its parameters was found, and praytimes.org's methods page now returns 404. Still for a Jaʿfarī reviewer.

The website must show the chosen method and make it easy to change. Note on the site: "Your local masjid may use a different method. Compare today's times with your masjid and adjust if needed."

### 5.4 Sunnah times
- **Shurūq** = sunrise (end of Fajr).
- **Ishrāq** = sunrise + 20 minutes. (Clarify on the site that the Ḍuḥā window runs until shortly before Dhuhr.)
- **Tahajjud** = start of the last third of the night (Maghrib → next Fajr). adhan has `SunnahTimes.lastThirdOfTheNight`. **VERIFY**.
  > **Verified:** `new SunnahTimes(prayerTimes).lastThirdOfTheNight` = Maghrib + ⅔ × (next day's Fajr − Maghrib). Core uses the previous day's Maghrib, so date D's Tahajjud is the night that ends at D's Fajr.

### 5.5 Edge cases that must be tested
- DST changes in both directions: Toronto (2027-03-14, 2027-11-07), London (2027-03-28, 2027-10-31), Sydney (southern hemisphere).
- No DST: Riyadh, Karachi, Jakarta.
- Half-hour or unusual offsets: Kolkata (+5:30), Tehran (+3:30), Kathmandu (+5:45).
- High latitude in summer: London, Edinburgh, Oslo, Reykjavik, Edmonton. Fajr and Isha must never be missing or NaN, and the high-latitude rule must apply.
- Date line: Auckland, Apia.
- Equator: Singapore, Nairobi, Quito.

---

## 6. Name-of-the-day rotation

- All five prayers on the same **local date** share the same name.
- `index = ((daysBetween(ANCHOR_DATE, localDate) % 99) + 99) % 99` → `names[index]` (number = index + 1).
- `ANCHOR_DATE` lives in `config/site.ts`. Set it to the public launch date so day 1 = Ar-Raḥmān. Everyone in the world on the same local date sees the same name, which makes the "Today's name" page shareable.
- Tahajjud and Shurūq use the name of the date they fall on. Tahajjud before Fajr uses that date's name, which works well: the night prayer introduces the day's name.
- The list follows the commonly circulated order of 99 names (the Tirmidhi narration), beginning with Ar-Raḥmān and not counting "Allah" itself. See §10 for the scholarly note required on the site.
- Decision logged: change daily, not per prayer. Five repetitions a day helps people remember.

---

## 7. Calendar events

### 7.1 Event types
| Event | When | Default | Length | Reminders | Busy? |
|---|---|---|---|---|---|
| Fajr, Dhuhr, Asr, Maghrib, Isha | prayer start (adhan time) | **always on** | `len` (default 15, range 10–20, step 5) | user's reminder settings | user setting (default Busy) |
| Jumuʿah (replaces Dhuhr on Fridays) | user's masjid time | on | 45 min | user's reminder settings | Busy |
| Shurūq · Fajr time ends | sunrise | off | 5 min | none | Free |
| Ishrāq / Ḍuḥā | sunrise + 20 min | off | `len` | 10 min only | Free |
| Tahajjud | last third of night | off | `len` | none (alarm at start only) | Free |
| Suhoor ends | Fajr, Ramadan only | on | 5 min | 30 min | Free |
| Iftar | Maghrib, Ramadan only | on | merged into Maghrib (see 7.3) | n/a | n/a |
| Sunnah fast reminder | evening before (at Isha) on Sun/Wed and before 13–15 Hijri | off | all-day note | none | Free |
| Friday prep | Thursday after Maghrib | off | 5 min | none | Free |

> **Implementation notes (Phase 1). Scholar review needed for the second point:**
> - The sunnah-fast note is an all-day event on the day *before* the fast (Sunday for Monday, Wednesday for Thursday, and the day before each of 13–15).
> - No fast note is created when the fast day falls in Ramadan, on Eid al-Fitr, on 10 Dhul-Ḥijjah or on the days of tashrīq (11–13 Dhul-Ḥijjah). This means there's no "white day 13" reminder in Dhul-Ḥijjah. The list lives in `core/hijri.ts` (`isNoFastReminderDay`).
> - Friday prep starts at Maghrib + event length + 5 min, so it doesn't overlap the Maghrib event.

### 7.2 Titles (names always present)
Format: `{Prayer} · Meeting with {Name}`

Title style setting (`ts`):
- `meaning` (default): `Dhuhr · Meeting with Ar-Raḥmān (The Most Merciful)`
- `name`: `Dhuhr · Meeting with Ar-Raḥmān`
- `arabic`: `Dhuhr · Meeting with الرَّحْمَٰن (Ar-Raḥmān)`

**There is no option to remove the name.** Keep titles short enough that the prayer name and the divine name show first in phone notifications.

Other titles:
- `Jumuʿah · Meeting with {Name}`
- `Shurūq · Fajr time ends`
- `Ishrāq · Meeting with {Name}`
- `Tahajjud · Meeting with {Name} in the last third of the night`
- Ramadan: Maghrib title becomes `Maghrib · Iftar · Meeting with {Name}`, and Fajr gets a separate `Suhoor ends` marker event.

### 7.3 Description template (plain text; keep under ~900 characters)
```
Your next meeting is with your Rabb.

{Arabic name} · Name {N} of 99
{Transliteration}: {Meaning}

"{Ayah translation}" ({Surah name} {s}:{a})

Before you stand: {beforeYouStand}

After salām: stay seated for two minutes →
{SITE}/names/{slug}

Adhkār after salah → {SITE}/adhkar
Times for {City label} · Travelling? → {SITE}/travel
Edit my calendar settings → {SITE}/?{currentParams}
```
- Write this as one template in `core/text.ts` so changes apply everywhere.
- If a name has no verified ayah yet (`ayah: null`), leave that line out. Never make one up.
- Jumuʿah adds: `Jumuʿah time is the one you entered. Check with your masjid.`
- **Measured (Phase 1):** the fixed parts of the template plus the edit link take ~550 characters. To stay near 900, reviewed content is limited to an ayah translation ≤ 160 characters and "before you stand" ≤ 140 (`CONTENT_LIMITS`, enforced by `validate-content`). The worst realistic case (the longest name plus the Friday note) is ~911 characters. Links leave `,` `:` `/` unescaped to keep them short.
- **Updated (December 2026):** with the real address (`https://tayyabahmed561.github.io/Aqimus-Salah`) and the pinned edit link (§9.1), the worst realistic case is ~1,040 characters, and a draft name's description is ~440. Accepted rather than dropping a link; tests bound it at 1,100.

### 7.4 ICS details (RFC 5545)
- `VCALENDAR` headers: `PRODID`, `VERSION:2.0`, `CALSCALE:GREGORIAN`, `METHOD:PUBLISH`, `X-WR-CALNAME:Salah · Meeting with your Rabb ({City})`, `X-WR-CALDESC`, `REFRESH-INTERVAL;VALUE=DURATION:PT12H`, `X-PUBLISHED-TTL:PT12H`.
- **Stable UIDs**: `{yyyy-mm-dd}-{eventType}-{locHash}@{domain}`. When the feed updates, events are replaced instead of duplicated. `locHash` = a short hash of the rounded lat/lng plus the method, so two subscriptions to different cities don't collide.
  > **Implementation note:** `locHash` (FNV-1a) also includes the Asr setting. Otherwise a Standard feed and a Hanafi feed for the same city would share UIDs, and some apps merge events with the same UID across calendars. Reminders, title style and length don't affect UIDs.
- `DTSTART`/`DTEND` as UTC (`Z`).
- `SUMMARY`, `DESCRIPTION`, `URL` (the name's page).
- `CLASS:PRIVATE` or `CLASS:PUBLIC` (see §8).
- `TRANSP:OPAQUE` (Busy) or `TRANSP:TRANSPARENT` (Free).
- One `VALARM` per enabled reminder: `ACTION:DISPLAY`, `TRIGGER:-PT30M` and `-PT10M` (`TRIGGER:PT0M` for "at prayer time"), `DESCRIPTION` = the title.
- Fold lines at 75 octets, escape commas, semicolons and backslashes, and use CRLF line endings.
- `Content-Type: text/calendar; charset=utf-8`.

### 7.5 Feed window and size
- **Subscription feed**: rolling window from today − 2 days to today + `FEED_DAYS_AHEAD` (start with 180 days). Because it refreshes, it never runs out.
- **Download file**: today → +365 days.
- **VERIFY** Google Calendar's limit on subscribed feed size. 180 days × ~6 events × ~1 KB is about 1 MB. If it's too big, shorten descriptions in the feed (keep the links) or reduce the window. Make `FEED_DAYS_AHEAD` and `DESCRIPTION_MODE` (`full`/`compact`) easy to change in config.
  > **Measured (Phase 1):** with default settings, each day is about 4.3 KB (≈5–6 events, draft descriptions). A 183-day feed is therefore ≈ 0.8 MB, or ≈ 1.3 MB with every extra on. The Google limit itself is still **VERIFY** and needs a deployed URL (part of the deferred manual testing). Measured from the Worker: the default Toronto feed is 832 KB.

---

## 8. Privacy modes (what coworkers see)

Correction to an earlier idea: an event has **one** title for everyone who can see it, so a "Simple" mode where coworkers see a short title while the owner sees the full name isn't possible. There are two modes:

| Mode | ICS | Coworkers see | Default |
|---|---|---|---|
| **Private** | `CLASS:PRIVATE` | "Busy" | ✅ |
| **Public** | `CLASS:PUBLIC` | the full title and description (a quiet form of dawah) | |

Plus **Show as**: Busy (`OPAQUE`, default) or Free (`TRANSPARENT`).

The settings screen shows a live preview of exactly what a coworker sees.

**VERIFY and document** (this goes on the setup pages):
- Whether each app honors `CLASS` from a *subscribed* feed (Google especially).
- Subscribed calendars usually **don't** count toward work free/busy in Google Workspace or Outlook. Anyone who wants coworkers' scheduling tools to see them as busy must **import the downloaded `.ics` into their main work calendar** instead. The trade-off: that copy doesn't auto-update, so they'll need to re-import yearly. Explain this clearly on the site.

---

## 9. Settings and the subscription URL (no accounts)

All settings are encoded in the feed URL. The server stores nothing.

### 9.1 Settings schema (`core/settings.ts`)
| Param | Meaning | Values / format | Default |
|---|---|---|---|
| `v` | settings version | integer | `1` |
| `lat`, `lng` | location | rounded to **2 decimals** (~1 km) for privacy and cache hits | required |
| `tz` | IANA timezone | e.g. `America/Toronto` | required |
| `loc` | display label | e.g. `Toronto, ON` (≤ 60 chars) | required |
| `cc` | country code | ISO-3166 alpha-2 | required (for `auto` method) |
| `m` | method | see §5.2 | `auto` |
| `asr` | Asr | `std` · `han` | `std` |
| `isha` | Isha twilight | `std` · `late` | `std` |
| `hlr` | high-latitude rule | `auto` · `mid` · `sev` · `ang` | `auto` |
| `adj` | offsets | `f,s,d,a,m,i` ints, e.g. `0,0,2,0,3,0` | `0,0,0,0,0,0` |
| `j` | Jumuʿah time | `HH:MM` (24h) or empty = use Dhuhr time with a "check your masjid" note | empty |
| `js` | Jumuʿah summer time | `HH:MM`, used when the date is in DST at `tz` | empty |
| `jo` | Jumuʿah on | `1`/`0` | `1` |
| `x` | extras | letters: `s` Shurūq, `i` Ishrāq, `t` Tahajjud, `r` Ramadan, `f` Sunnah fasts, `k` Friday prep | `r` |
| `hj` | Hijri date adjustment for local moon sighting | `-1` (months start a day later locally) · `0` · `1` | `0` |
| `rem` | reminders | comma list of minutes: `30,10` (`0` = at start) | `30,10` |
| `len` | event length | `10` · `15` · `20` | `15` |
| `vis` | visibility | `pri` · `pub` | `pri` |
| `busy` | show as busy | `1`/`0` | `1` |
| `ts` | title style | `meaning` · `name` · `arabic` | `meaning` |
| `lang` | content language | `en` (more later) | `en` |

- `decode()` must be forgiving: unknown params are ignored and invalid values fall back to defaults. A feed must **never** fail because of a bad param. If `lat`/`lng`/`tz` are missing, return a small valid calendar with one event saying "Your link is incomplete. Set it up again at {SITE}".
- `encode()` always writes `v` and every choice that moves prayer times (`m`, `asr`, `isha`, `hlr`, `adj`). Anything else is left out when it equals its default, to keep links short. A link without `v` is read as version 1.
- **Links are frozen once subscribed.** Calendar links carry *pinned* settings (`pinChoices()`): `m=auto` and `hlr=auto` are written as the method and rule they resolve to today, so improving a country default never moves an existing calendar. The settings screen does the reverse when it opens a link (`unpinChoices()`): a pinned value that still equals today's automatic choice shows as "Automatic", so changing city still picks the local method. The defaults in `DEFAULTS` are the version-1 defaults; changing one means a new `v`.
- Event UIDs depend only on the date, the event type, the rounded location, the resolved method and the Asr choice, so pinning doesn't change them (a test freezes one UID).
- **New features default to off for existing links**, so nobody's calendar changes unexpectedly. Exception: improvements to content or wording, which apply to everyone.

### 9.2 Feed endpoints (`apps/feed`)
- `GET /feed.ics?{params}`: subscription feed.
- `GET /download.ics?{params}`: 12-month snapshot with `Content-Disposition: attachment`.
- `GET /preview.json?{params}`: today's computed times and name (used by the settings preview and the extension if needed; the site can also compute locally with `core`).
- Caching: normalize the params, use that as the Cache API key, and send `Cache-Control: public, max-age=21600`. Output is deterministic for a given (params, date).
- No logging of query strings beyond what Cloudflare does by default. Write this in the privacy note.

### 9.3 "Add to calendar" links (**VERIFY each URL format**)
- **Google**: `https://calendar.google.com/calendar/render?cid=` + `encodeURIComponent('webcal://…/feed.ics?…')`, then the reminder setup step (§11).
- **Apple**: `webcal://…/feed.ics?…`
- **Outlook.com / Microsoft 365**: `https://outlook.live.com/calendar/0/addfromweb?url=…&name=…` (and the `outlook.office.com` equivalent for work accounts).
- **Copy link** button for any other app.
- **Download .ics** button.

---

## 10. Religious content rules (strict)

These rules apply to every file in `content/`:

1. **Never invent** hadith, hadith gradings, ayah references, scholar quotes or "virtues" of acts. If a source can't be verified, write `"TODO: needs source"` and set `reviewStatus: "draft"`.
2. Every name entry, dhikr and du'a has a `sources` array (Qur'an `surah:ayah`, or hadith collection + number + grading as stated by a named grader).
3. Every entry has `reviewStatus`: `"draft"` | `"reviewed"` and `reviewedBy`. **The feed shows only the name, meaning and number until the entry is `reviewed`.** The ayah, "before you stand" and the link to the reflection appear only after review. CI warns about draft entries.
4. **Qur'an Arabic text**: use the Tanzil text (verbatim, unmodified, with attribution as required by its license). **VERIFY** the license terms.
5. **Qur'an translation**: choose one whose license allows reuse (**VERIFY**). Don't copy Saheeh International or other copyrighted translations without permission. Until a translation is chosen, `ayah.translation` stays empty and the line is left out.
6. The **99 names list**: the website explains that the commonly circulated list comes from a narration in Tirmidhi, that scholars have discussed whether the listing itself is part of the hadith, and that Allah's names aren't limited to 99.
7. **Friday salawat**: present "send abundant salawat on Friday" with its sourced hadith. If "40 salawat" is shown, it needs a verified source; otherwise leave the specific number out.
8. The site credits the reviewing scholar(s) on `/about`.

Claude Code may write **draft** reflections and "before you stand" lines to fill in the structure, but each must be clearly marked `reviewStatus: "draft"` and must not cite sources it can't verify.

### 10.1 `content/names.json` schema
```jsonc
{
  "number": 1,
  "slug": "ar-rahman",
  "arabic": "الرَّحْمَٰن",
  "transliteration": "Ar-Raḥmān",
  "meaning": "The Most Merciful",
  "meaningLong": "The One whose mercy encompasses all creation",
  "ayah": {                       // null if not yet verified
    "ref": "7:156",
    "surah": "Al-Aʿrāf",
    "arabic": "…",                // Tanzil text
    "translation": "",            // empty until licensed translation chosen
    "translationSource": ""
  },
  "beforeYouStand": "You are about to meet the One whose mercy came before His anger. Bring the thing you feel worst about.",
  "reflection": "markdown, ~2-minute read",
  "dua": { "arabic": "", "transliteration": "", "translation": "", "source": "" },
  "action": "One small thing to do today that reflects this name.",
  "sources": [{ "type": "quran", "ref": "7:156" }],
  "reviewStatus": "draft",
  "reviewedBy": null,
  "translations": { }             // future: { "ur": {...}, "ar": {...} }
}
```
`scripts/validate-content.ts` checks: exactly 99 entries, numbers 1–99 unique, slugs unique, required fields present, Arabic text non-empty, and lists draft entries.

### 10.2 Other content files
- `adhkar-after-salah.json`: the core sequence after the obligatory prayers (istighfār ×3, *Allāhumma anta-s-salām…*, Āyat al-Kursī, tasbīḥ/taḥmīd/takbīr counts, etc.). Each item has Arabic, transliteration, translation, count, sources and reviewStatus.
- `salah-steps.json`: step-by-step salah for new Muslims (position, what's said, Arabic, transliteration, translation, audio file reference). Note where madhabs differ instead of picking one silently.
- `friday.json`: Surah al-Kahf, salawat, du'a hour, ghusl. Sourced.

---

## 11. Platform behaviour and setup guides

Each gets a page at `/setup/{platform}` with a short GIF or screenshots. **VERIFY all of these by real testing before launch.** Expected behaviour:

| App | Subscribe | Uses our reminders? | Notes for the guide |
|---|---|---|---|
| **Google Calendar** | Web only: Settings → Add calendar → From URL (or our `cid` link). Android has no subscribe UI. | **Usually no.** Google tends to ignore VALARM in subscribed/imported calendars. | Required step: open the new calendar's settings → Event notifications → add 30 min and 10 min. Refresh can take up to ~24 h. |
| **Apple Calendar** (iOS/macOS) | One tap on `webcal://` | Yes, if "Remove Alerts" is off | Tell users to leave "Remove Alerts" unchecked. Set auto-refresh to "Every hour" or "Every day". |
| **Outlook** (web/desktop/mobile) | "Subscribe from web" | Partly. Outlook supports **one** reminder per event. | Settings screen offers a choice of 30 or 10 when Outlook is chosen. **VERIFY** whether subscribed feeds' alarms are honored. |
| Proton, Fastmail, Thunderbird, others | Standard URL subscription | Usually yes | Generic guide plus the copy-link button |
| Samsung Calendar | Through a synced Google account | Same as Google | Link to the Google guide |

---

## 12. Website (`apps/web`)

### 12.1 Pages
| Route | Purpose |
|---|---|
| `/` | Hero ("You never miss a meeting with your boss. Don't miss this one.") plus the **settings screen** (§12.2). If a query string is present, settings are prefilled (this is where "Edit my calendar settings" lands). |
| `/today` | Today's name, big and beautiful, with a link to its page |
| `/names` | All 99 names, numbered, with progress ("Today: 37 of 99") |
| `/names/[slug]` | Arabic, transliteration, meaning, ayah, ~2-minute reflection, du'a, one action, sources, review credit. Designed to be read sitting in the spot you prayed in: calm, distraction-free, large type, dark mode. |
| `/adhkar` | Adhkār after salah, with optional tap counters (state in memory only) |
| `/learn-salah` | Step-by-step salah and du'as with audio, for new Muslims and kids |
| `/friday` | Surah al-Kahf, salawat, Friday sunnah |
| `/travel` | Uses the browser's location to show today's local times, offers a temporary travel feed, and explains how to hide the home calendar while away. Links to an explanation of shortening and combining prayers while travelling, noting madhab differences. |
| `/setup/google`, `/setup/apple`, `/setup/outlook`, `/setup/other` | Setup guides (§11) |
| `/slack-teams` | Guide to showing "In a meeting with my Rabb" status. **VERIFY**: Slack's Google Calendar/Outlook apps set status only from the *primary* calendar, so users need the imported `.ics` in their main calendar for this. |
| `/whats-new` | Rendered from `content/changelog.md`. New optional features are announced here with a "Turn it on" button that opens the settings screen. |
| `/about` | Mission, open source, privacy statement, scholar credits, attributions (GeoNames, Tanzil, adhan-js, translation source) |

### 12.2 Settings screen (main flow)
Rule: most people only touch **location** and **Asr**. Everything else has a default.

1. **Location**: search box (client-side search of `cities.min.json`, matching on city, region and country, ranked by population) or a "Use my location" button (`navigator.geolocation` + `Intl.DateTimeFormat().resolvedOptions().timeZone`, nearest city for the label). Shows: `Method: ISNA (recommended for Canada) · Change`.
2. **Prayer times**
   - Asr: segmented control `Standard | Hanafi` (on the main screen)
   - **Advanced** (collapsed): method dropdown, Isha twilight, high-latitude rule, per-prayer ± minute adjustments
3. **On my calendar** (toggles): Jumuʿah (on, with time field and optional summer time), Shurūq (off), Ishrāq/Ḍuḥā (off), Tahajjud (off), Ramadan suhoor and iftar (on), Sunnah fasts (off), Friday prep (off). The five daily prayers are listed as always on, not toggleable.
4. **Reminders**: 30 min (on), 10 min (on), at prayer time (off), event length slider 10/15/20.
5. **Title style**: with meaning (default) / name only / with Arabic. *(Names are always shown. There's no off switch.)*
6. **What coworkers see**: `Private | Public` and Show as `Busy | Free`, with a live preview.
7. **Live preview panel**: today's events with real computed times (using `core` in the browser), the reminders, and what a coworker sees.
8. **Add buttons**: Add to Google · Add to Apple · Add to Outlook · Copy link · Download .ics. After Google, show the reminder setup step inline.

Design: calm, minimal, respectful. Large Arabic typography (an open-licensed Arabic font such as Amiri or Noto Naskh Arabic), dark mode, fully accessible (keyboard, screen-reader labels, contrast), fast on cheap phones, and no third-party trackers or analytics. If analytics are ever added, use a cookieless, aggregate-only tool.

---

## 13. Travel handling

Problem: events are fixed moments in time calculated for the home city. A traveller's calendar shows them at the right *moment* in the wrong *place* (a Toronto Dhuhr shows at 5 PM in London).

Solution:
1. Every description includes `Times for {City} · Travelling? → {SITE}/travel`.
2. `/travel` detects the current location, shows local times, and creates a **travel feed** link (same settings, new location). The calendar name includes "(Travel)" so it's easy to hide.
3. The guide explains: subscribe to the travel feed, hide the home calendar while away, and unhide it on return.
4. The browser extension (Phase 5) detects a timezone change and prompts: "Looks like you're travelling. Update your times?"

---

## 14. Build phases and acceptance criteria

### Phase 0: Scaffolding
- pnpm monorepo, TypeScript strict, ESLint/Prettier, Vitest, CI workflow.
- `config/site.ts` with placeholders.
- **Done when:** `pnpm i && pnpm test && pnpm build` pass in CI on an empty skeleton.

### Phase 1: Core engine (`packages/core`)
- `settings.ts` (schema, defaults, encode/decode, validation) with round-trip tests.
- `methods.ts` + `times.ts` using adhan-js. Tests for every edge case in §5.5.
- `names.ts` rotation with tests: anchor date → #1, +98 days → #99, +99 days → #1, the same name for all prayers on a date, correct across DST changes.
- `hijri.ts`: Ramadan and white-day detection with Umm al-Qura. Note on the site that local moon sighting may differ by a day.
- `events.ts` + `text.ts`: all event types, Jumuʿah replacing Dhuhr on Fridays, summer Jumuʿah when DST is in effect, Ramadan title changes, the rule that draft content only shows name, meaning and number.
- `ics.ts`: valid RFC 5545 output with stable UIDs. Validate with an ICS parser in tests (e.g. `node-ical`) and by hand with an online validator.
- `content/names.json` with all 99 entries (number, slug, Arabic, transliteration, meaning filled; the rest draft/TODO) + `validate-content.ts`.
- `scripts/gen-sample-ics.ts` writes sample feeds for Toronto (Standard and Hanafi), Kitchener, London, Riyadh, Jakarta, Oslo and Sydney to `samples/`.
- **Done when:** all tests pass; sample `.ics` files import cleanly into Apple Calendar and Google Calendar with correct local times on DST-change days; Hanafi Asr is later than Standard every day; no NaN or missing times at high latitudes.

### Phase 2: Feed service (`apps/feed`)
- Worker with `/feed.ics`, `/download.ics` and `/preview.json`, plus caching and the forgiving decode.
- `wrangler` config and a deploy script.
- **Done when:** subscribing to a deployed feed URL works in Google, Apple and Outlook; editing a name's text in `content/` and redeploying updates existing subscribers' events (same UIDs, no duplicates) after the app's refresh; response time from cache < 100 ms.

> **Status (2026-11-29):** built and tested locally. `apps/feed/src/handler.ts` is a pure `(request, {now, cache, waitUntil})` function, with unit tests that use an in-memory cache. Under `wrangler dev` (workerd): the first build takes ~115 ms, cached responses ~3 ms, and the bundle is 72 KB gzipped. Request logs and wrangler telemetry are both off. **Deferred to manual testing:** `wrangler deploy` (needs a Cloudflare account and domain), and subscribing in Google, Apple and Outlook. The owner chose to build first and test afterwards. Toolchain: Node is pinned in `.nvmrc` (22.23.5), which current wrangler and Astro 7 need.

### Phase 3: Website MVP (`apps/web`)
- `scripts/build-cities.ts` (GeoNames → `cities.min.json`, cities with population ≥ 15,000, fields: name, ascii name, admin1, country, lat, lng, tz, population; target < 1.5 MB gzipped, or split by first letter).
- Settings screen with live preview, Add buttons, setup guides, `/today`, `/names`, `/names/[slug]`, `/travel`, `/whats-new` and `/about`.
- **Done when:** someone new to it can go from landing page to subscribed calendar in under 60 seconds on a phone; Lighthouse ≥ 95 for performance and accessibility; no third-party requests besides fonts (self-host the fonts if possible).

> **Status (2026-11-29):** built. Astro 7 static site, 109 pages.
> - **The form is the link:** settings inputs are named after URL params, and core's `decode()`/`encode()` do all parsing, so the website has no settings logic of its own.
> - **City index:** 34,253 cities, 0.76 MB gzipped. It's fetched only when the search box is first used. "Use my location" finds the nearest city on the device.
> - **Measured:** Lighthouse (mobile, local) scores 99–100 for performance, 100 for accessibility and 100 for best practices on `/`, `/today`, `/names/ar-rahman`, `/travel` and `/setup/google`. There are no third-party requests: Amiri is self-hosted through @fontsource, and Astro and wrangler telemetry are off. The settings script is 38 KB gzipped, including the whole engine.
> - **Checked in headless Chrome:** prefill from a link, the live preview with real times, the method line, links being built, and the empty state.
> - **Deferred to manual testing:** the 60-second phone test; the add-to-calendar URL formats (§9.3, still **VERIFY**); setup-guide screenshots; and the travel feed from a real trip.
> - **Added to core for this phase:** `calendarLinks()` (Outlook gets only the first reminder), a `travel` flag (`tr=1`, adds "· Travel" to the calendar name), and `createCitySearch()`/`withCity()`.

### Phase 4: Content and extras pages
- `/adhkar`, `/learn-salah` (with audio), `/friday`, `/slack-teams`.
- Content review workflow: a `REVIEW.md` checklist for the scholar; the review status shows on each page.
- **Done when:** all 99 names are `reviewed` (this depends on the scholar, not code) and the feed automatically shows the full descriptions for reviewed names.

> **Status (2026-11-29):** built. `/adhkar` (with in-memory tap counters), `/learn-salah`, `/friday` and `/slack-teams` are done, and all of them render through one `ContentList` component.
> - **Publishing rule:** one rule, `isPublished()` in `apps/web/src/publish.ts`, applies across the site. Drafts are hidden publicly. `pnpm --filter @aqimus/web preview:drafts` shows them in place with a DRAFT badge, for the reviewer.
> - **Draft content:** written for adhkār (7), salah steps (9) and Friday (4). Every source is `TODO: needs source`, and Qur'an text and translations are left empty until Tanzil and a licensed translation are in place.
> - **Review workflow:** `REVIEW.md` holds the scholar's checklist and the open decisions (name order, paired names such as Aḍ-Ḍārr/An-Nāfiʿ, the fast-reminder exclusions). `validate-content` checks every content file against one shared rule set.
> - **Waiting on the scholar:** audio for `/learn-salah`, and every `reviewed` status.

### Phase 5: Browser new-tab extension (`apps/extension`)
- Manifest V3, Chrome + Firefox.
- Setup: paste your feed link (or open the extension from the website, which passes settings).
- New tab shows: today's name (Arabic, transliteration, meaning, number), the next prayer and a countdown, and today's five times. Calculated locally with `core`, works offline, no network calls except opening our pages.
- Detects timezone changes and offers the travel prompt.
- **Done when:** the extension passes store review requirements, and its times match the feed for the same settings.

> **Status (2026-11-29):** built (`apps/extension`, MV3, Vite).
> - **New tab:** shows today's name, the next prayer with a countdown, and today's five times. It calls core's `buildEvents()` for today and tomorrow and picks the next prayer with `nextObligatory()`, so its times are the feed's times by construction. Jumuʿah at the masjid time is included.
> - **Setup:** the options page accepts any link the site gives out: the feed, webcal, Google, Outlook, the edit link, or a bare query.
> - **Travel prompt:** appears when the browser's timezone differs from both the one at setup and the location's.
> - **Store-review facts:** no network requests (the module-preload polyfill is off, and there's no `fetch`/XHR in the bundle), no `eval`, no inline scripts, one permission (`storage`), and Firefox `data_collection_permissions: none`. The engine is 35 KB gzipped.
> - **Checked:** the built new tab, run in headless Chrome against a stubbed `chrome.storage`, gives the same times as the website preview. The travel prompt shows under a different timezone.
> - **Deferred to manual testing:** loading the unpacked extension in Chrome and Firefox (Chrome no longer allows `--load-extension` from the command line) and store submission. The Firefox `gecko.id` is a placeholder until the domain is chosen.
> - **Shared design:** tokens, base styles and the Amiri font now live in `packages/design`, used by both the website and the extension.

### Phase 6: Launch checklist
- [ ] All the **VERIFY** items in this file have been checked and the results written into the relevant section.
- [ ] Real-device tests: iPhone, Mac, Android with Google Calendar, Google web, Outlook web, Outlook desktop, Outlook mobile.
- [ ] Reminders fire at 30 and 10 minutes on each platform (following the setup guide).
- [ ] DST change spot checks done in a live calendar.
- [ ] Private mode shows "Busy" to a second test account.
- [ ] Scholar review complete; credits on `/about`.
- [ ] Licenses and attributions in place.
- [ ] README explains how to contribute translations and content corrections.

#### Deferred manual checks (the owner chose to build everything first, then test)

These came up while building Phases 1–5. Work through them in this order:

**Before deploying**
- [x] Hosting decided (December 2026): website on GitHub Pages (`tayyabahmed561.github.io/Aqimus-Salah`), feed on a Cloudflare Worker at its free `workers.dev` address, no domain. `config/site.ts` holds both addresses and the event-UID domain; Astro's `site`/`base` come from it; `gecko.id` is `aqimus-salah@tayyabahmed561.github.io`.
- [ ] Create the Cloudflare account and choose its `workers.dev` subdomain; make `feedUrl` in `config/site.ts` and `name` in `apps/feed/wrangler.toml` match it.
- [ ] Decide the high-latitude rule (§5.3) before launch: links pin it.
- [ ] Set `anchorDate` in `config/site.ts` to the launch date (day 1 = Ar-Raḥmān).
- [ ] `wrangler login`, then `pnpm --filter @aqimus/feed deploy`. Make the repo public and set Pages → Source to "GitHub Actions" (`.github/workflows/pages.yml` deploys on push).
- [ ] On the deployed Worker, measure CPU time per feed (free plan: 10 ms). Locally it's ~12 ms warm after the December 2026 optimisations (it was ~90 ms). Also check whether the Cache API works on `workers.dev` (two requests, compare `cf-cache-status` and timing): Cloudflare's docs disagree.

**Calendar apps** (generate local samples with `pnpm gen:samples`, then use the deployed feed)
- [ ] Import `samples/*.ics` into Apple Calendar and Google Calendar. Check the local times on DST days (Toronto 2027-03-14 and 11-07, London 03-28 and 10-31, Sydney 04-04 and 10-03), the titles, and that the 30- and 10-minute reminders appear in Apple.
- [ ] Subscribe through each Add button: Google (`cid`), Apple (`webcal://`), Outlook.com and Outlook for work (`addfromweb`). These URL formats are still **VERIFY** (§9.3).
- [ ] Google: does a feed of about 0.8 MB (Toronto, defaults) load? Is the subscribed-feed size limit OK (§7.5)?
- [ ] Do the apps honor `CLASS:PRIVATE` from a subscribed feed? Does a second account see only "Busy" (§8)?
- [ ] Outlook: are reminders from subscribed feeds honored (§11)?
- [ ] Edit a name's text, redeploy, and check that subscribers' events update without duplicates (Phase 2).
- [ ] Response time from the edge cache is under 100 ms (it's ~3 ms locally).

**Website and extension**
- [ ] From the landing page to a subscribed calendar in under 60 seconds, on a phone.
- [ ] "Use my location" and the travel feed on a real trip, or with a spoofed location.
- [ ] Load the unpacked extension in Chrome and Firefox (`apps/extension/dist`). Run setup with a copied link, check the new tab, and check the travel prompt after changing the system timezone.
- [ ] Slack and Teams status from an imported `.ics` in a primary work calendar (§12.1).
- [ ] Setup-guide screenshots and GIFs (§11).

**Content** (scholar; see `REVIEW.md`)
- [ ] Review all names and content. Settle the open decisions: name order, paired names such as Aḍ-Ḍārr and An-Nāfiʿ, and the fast-reminder exclusions.
- [ ] Check the Jaʿfarī parameters with a Jaʿfarī reviewer (compared with al-Khoei London: Fajr 7 min earlier, Maghrib 10 min later; see §5.3).
- [ ] Choose the Qur'an translation (licensed) and add the Tanzil text, with attribution.
- [ ] Record audio for `/learn-salah`.

---

## 15. Future / maybe
- **Masjid timetables**: let a masjid submit its iqamah timetable (CSV template), or partner with an existing network such as Mawaqit if an official, permitted integration is possible. Never scrape. Location-based calculation stays the core.
- **Translations** of the content: Urdu, Arabic, Turkish, Malay/Indonesian, French, Bengali, Somali. Contributed through PRs to `content/`.
- **Google OAuth "write directly to my calendar"** option, which would allow per-event reminders on Google without manual setup (requires Google app verification).
- **Change the name at Maghrib** (Islamic day boundary) instead of at midnight: considered and rejected for v1 because it's confusing in a Gregorian calendar. Revisit if users ask.

---

## 16. Decisions log
| Decision | Choice | Why |
|---|---|---|
| Subscription vs import | Subscription first, download as fallback | Updates reach everyone automatically; never runs out |
| Name rotation | Daily, shared by all prayers that day, synced worldwide | Five repetitions a day helps memory; shared "today's name" |
| Name in title | **Always on, no option to turn off** | The core idea of the product |
| Event length | 15 min default (10–20) | Takes little calendar space; realistic for salah |
| Privacy default | Private | A user's faith practice is theirs to share |
| "Simple" coworker mode | Dropped | Not technically possible: one title per event |
| Shurūq | Labelled "Fajr time ends", not a prayer | Accuracy for new Muslims |
| Location data | Rounded to ~1 km, never stored | Privacy |
| City search | Static GeoNames index, client-side | No API costs, no location sent to a server |
| Mobile app, share image | Not doing | Keep focus on the calendar |
| Content | Scholar-reviewed before it shows in feeds | Trust and accuracy |
| Project name | **Aqimus Salah** (أَقِيمُوا الصَّلَاة, "establish the prayer," Qur'an 2:43) | The Qur'an's own command, addressed to everyone (plural), rather than a descriptive English name. Kept distinct from the in-event wording "Meeting with your Rabb / Meeting with {Name}" (§7.2), which stays as-is. |

---

## 17. Instructions for Claude Code
1. Start with **Phase 0 → Phase 1**. Don't start the website until the core engine's tests pass and the sample `.ics` files have been imported and checked.
2. Keep `packages/core` pure: no network, no file system, no `Date.now()` inside functions (pass `now` in), so everything is deterministic and testable.
3. For every **VERIFY** item: check the current docs or test it, then update this file with what you found (add a short "Verified: …" note under the item).
4. Follow §10 strictly. When unsure about any religious content, leave a `TODO` and mark it `draft`. Don't guess.
5. Commit in small, well-described steps. Keep `content/changelog.md` updated with user-facing changes.
6. Ask the project owner before changing anything in the Decisions log (§16).

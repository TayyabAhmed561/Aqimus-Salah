# Aqimus Salah

أَقِيمُوا الصَّلَاة: "establish the prayer" (Qur'an 2:43).

Aqimus Salah puts the five daily prayers into your own calendar as **meetings**, with reminders 30
and 10 minutes before. Each day's meetings are titled with one of the 99 Names of Allah, so you
know who you are about to meet:

> **Dhuhr · Meeting with Ar-Raḥmān (The Most Merciful)**

Free, open source, no accounts, no tracking. See [PLAN.md](PLAN.md) for the full project plan.

## Development

Requires Node 20+ and pnpm (`corepack enable`).

```sh
pnpm i
pnpm test               # unit tests
pnpm lint && pnpm typecheck
pnpm validate:content   # checks content/ against its schema
pnpm gen:samples        # writes sample .ics feeds to samples/
```

## Layout

- `packages/core`: pure TypeScript engine (settings, prayer times, names, events, ICS).
- `content/`: names of Allah and other content (single source of truth).
- `config/site.ts`: domain, anchor date, feed window.
- `scripts/`: content validation and sample generation.

## Contributing content

Religious content follows strict sourcing rules (PLAN.md §10). Never add a hadith, grading or
ayah reference you can't verify. Mark anything unverified `reviewStatus: "draft"`.

Code: MIT. Content: CC BY 4.0 (see `CONTENT_LICENSE.md`).

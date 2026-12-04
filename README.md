# Aqimus Salah

أَقِيمُوا الصَّلَاة: "establish the prayer" (Qur'an 2:43).

Aqimus Salah puts the five daily prayers into your own calendar as **meetings**, with reminders 30
and 10 minutes before. Each day's meetings are titled with one of the 99 Names of Allah, so you
know who you are about to meet:

> **Dhuhr · Meeting with Ar-Raḥmān (The Most Merciful)**

Free, open source, no accounts, no tracking. See [PLAN.md](PLAN.md) for the full project plan.

## Development

Requires the Node version in `.nvmrc` (`nvm use`) and pnpm (`corepack enable`).

```sh
pnpm i
pnpm test               # unit tests
pnpm lint && pnpm typecheck
pnpm validate:content   # checks content/ against its schema
pnpm gen:samples        # writes sample .ics feeds to samples/
```

## Feed service (`apps/feed`)

A Cloudflare Worker serving `/feed.ics`, `/download.ics` and `/preview.json`.

```sh
pnpm --filter @aqimus/feed dev      # local workerd on http://127.0.0.1:8787
pnpm --filter @aqimus/feed build    # bundle check (wrangler --dry-run)
pnpm --filter @aqimus/feed deploy   # needs `wrangler login`
```

It runs on Cloudflare's free `workers.dev` address (`feedUrl` in `config/site.ts`). That address
and the link format are permanent once people subscribe: see PLAN.md §9.1.

Try `http://127.0.0.1:8787/preview.json?lat=43.65&lng=-79.38&tz=America/Toronto&cc=CA`.

## Website (`apps/web`)

A static Astro site: the settings screen, the 99 names, travel and setup guides. It is published
to GitHub Pages (`https://tayyabahmed561.github.io/Aqimus-Salah`) by `.github/workflows/pages.yml`
on every push to `main`. Internal links go through `sitePath()` so they work under that path.

```sh
pnpm --filter @aqimus/web dev       # http://localhost:4321
pnpm --filter @aqimus/web build     # → apps/web/dist, served under /Aqimus-Salah
pnpm build:cities                   # refresh data/cities.min.json from GeoNames
```

## Browser extension (`apps/extension`)

A new-tab page with today's name, the next prayer and today's times, worked out on the device.

```sh
pnpm --filter @aqimus/extension build   # → apps/extension/dist (load unpacked)
pnpm --filter @aqimus/extension zip     # store upload
pnpm build:icons                        # regenerate the PNG icons
```

## Layout

- `packages/core`: pure TypeScript engine (settings, prayer times, names, events, ICS, preview).
- `apps/feed`: the calendar feed Worker.
- `apps/web`: the website.
- `apps/extension`: the new-tab browser extension.
- `packages/design`: colours, base styles and the Arabic font shared by the site and extension.
- `data/cities.min.json`: city search index (GeoNames, CC BY 4.0).
- `content/`: names of Allah and other content (single source of truth).
- `config/site.ts`: site and feed addresses, the event-UID domain, anchor date, feed window.
- `scripts/`: content validation and sample generation.

## Contributing content

Religious content follows strict sourcing rules (PLAN.md §10). Never add a hadith, grading or
ayah reference you can't verify. Mark anything unverified `reviewStatus: "draft"`.

Code: MIT. Content: CC BY 4.0 (see `CONTENT_LICENSE.md`).

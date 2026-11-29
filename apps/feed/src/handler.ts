/**
 * The feed service, as a plain function of (request, clock, cache) so it runs
 * the same in the Worker and in tests. No logging: query strings carry a
 * location, and we keep nothing (PLAN.md §9.2).
 */
import {
  buildFeed,
  buildPreview,
  decode,
  encode,
  feedDate,
  isLocated,
  toIsoDate,
  type FeedKind,
  type Settings,
} from '@aqimus/core';
import { SITE } from '../../../config/site.js';

/** The subset of the Workers Cache API we use. */
export interface FeedCache {
  match(key: Request): Promise<Response | undefined>;
  put(key: Request, response: Response): Promise<void>;
}

export interface Deps {
  now: Date;
  cache: FeedCache;
  /** Lets cache writes finish after the response is sent. */
  waitUntil(promise: Promise<unknown>): void;
}

export const MAX_AGE_SECONDS = 6 * 60 * 60;

const COMMON_HEADERS = {
  'Cache-Control': `public, max-age=${MAX_AGE_SECONDS}`,
  'Access-Control-Allow-Origin': '*',
};

function calendar(kind: FeedKind, settings: Settings, now: Date): Response {
  const { ics } = buildFeed({ settings, now, kind, site: SITE });
  return new Response(ics, {
    headers: {
      ...COMMON_HEADERS,
      'Content-Type': 'text/calendar; charset=utf-8',
      ...(kind === 'download' && {
        'Content-Disposition': `attachment; filename="${downloadName(settings)}"`,
      }),
    },
  });
}

function preview(settings: Settings, now: Date): Response {
  const body = isLocated(settings) ? buildPreview(settings, now, SITE) : null;
  return Response.json(body ?? { error: 'lat, lng and tz are required' }, {
    status: body ? 200 : 400,
    headers: COMMON_HEADERS,
  });
}

/** `aqimus-salah-toronto-on.ics`; ASCII only, so it is safe in a header. */
export function downloadName(s: Settings): string {
  const slug = s.loc
    .normalize('NFKD')
    .replace(/\p{M}/gu, '') // drop the accents NFKD split off: í → i
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `aqimus-salah${slug ? `-${slug}` : ''}.ics`;
}

type Route = (settings: Settings, now: Date) => Response;

const ROUTES: Record<string, Route> = {
  '/feed.ics': (s, now) => calendar('feed', s, now),
  '/download.ics': (s, now) => calendar('download', s, now),
  '/preview.json': preview,
};

/**
 * Output is deterministic for (path, normalized settings, local date), so that
 * triple is the cache key: equivalent links share an entry, and tomorrow's
 * window gets a fresh one.
 */
function cacheKey(path: string, settings: Settings, now: Date): Request {
  const date = toIsoDate(feedDate(settings, now));
  return new Request(`https://cache.${SITE.domain}${path}?${encode(settings)}&d=${date}`);
}

export async function handle(request: Request, deps: Deps): Promise<Response> {
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: COMMON_HEADERS });
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const url = new URL(request.url);
  const route = ROUTES[url.pathname];
  if (!route) return new Response('Not found', { status: 404 });

  const settings = decode(url.searchParams);
  const key = cacheKey(url.pathname, settings, deps.now);
  let response = await deps.cache.match(key);
  if (!response) {
    response = route(settings, deps.now);
    deps.waitUntil(deps.cache.put(key, response.clone()));
  }
  return request.method === 'HEAD' ? new Response(null, response) : response;
}

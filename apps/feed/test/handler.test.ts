import ical from 'node-ical';
import { describe, expect, it } from 'vitest';
import { MAX_AGE_SECONDS, downloadName, handle, type FeedCache } from '../src/handler.js';
import { decode } from '@aqimus/core';

const TORONTO = 'lat=43.65&lng=-79.38&tz=America/Toronto&cc=CA&loc=Toronto, ON';
const NOW = new Date('2027-04-06T15:00:00Z');

/** In-memory stand-in for the Workers Cache API that records hits. */
function memoryCache() {
  const store = new Map<string, Response>();
  const stats = { hits: 0, puts: 0 };
  const cache: FeedCache = {
    async match(key) {
      const hit = store.get(key.url);
      if (hit) stats.hits++;
      return hit?.clone();
    },
    async put(key, response) {
      stats.puts++;
      store.set(key.url, response);
    },
  };
  return { cache, stats, store };
}

async function call(path: string, opts: { method?: string; now?: Date; cache?: FeedCache } = {}) {
  const pending: Promise<unknown>[] = [];
  const res = await handle(
    new Request(`https://feed.example.org${path}`, { method: opts.method }),
    {
      now: opts.now ?? NOW,
      cache: opts.cache ?? memoryCache().cache,
      waitUntil: (p) => pending.push(p),
    },
  );
  await Promise.all(pending);
  return res;
}

describe('/feed.ics', () => {
  it('returns a cacheable calendar that parses', async () => {
    const res = await call(`/feed.ics?${TORONTO}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/calendar; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toBe(`public, max-age=${MAX_AGE_SECONDS}`);
    expect(res.headers.get('Content-Disposition')).toBeNull();
    const events = Object.values(ical.sync.parseICS(await res.text())).filter(
      (x) => x?.type === 'VEVENT',
    );
    expect(events.length).toBeGreaterThan(900);
  });

  it('serves the second request from cache, keyed on normalized settings and local date', async () => {
    const { cache, stats } = memoryCache();
    const first = await (await call(`/feed.ics?${TORONTO}`, { cache })).text();
    const reordered =
      'cc=ca&loc=Toronto, ON&tz=America/Toronto&lng=-79.3832&lat=43.6532&utm=x&len=15';
    const second = await (await call(`/feed.ics?${reordered}`, { cache })).text();
    expect(stats).toEqual({ hits: 1, puts: 1 });
    expect(second).toBe(first);

    // Next local day in Toronto → new window → new entry.
    await call(`/feed.ics?${TORONTO}`, { cache, now: new Date('2027-04-07T15:00:00Z') });
    expect(stats.puts).toBe(2);
  });

  it('never fails on a bad link: incomplete links get a one-event calendar', async () => {
    const res = await call('/feed.ics?lat=oops&m=???');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('SUMMARY:Your prayer calendar link is incomplete');
  });
});

describe('/download.ics', () => {
  it('is an attachment with a 12-month snapshot', async () => {
    const res = await call(`/download.ics?${TORONTO}`);
    expect(res.headers.get('Content-Disposition')).toBe(
      'attachment; filename="aqimus-salah-toronto-on.ics"',
    );
    const text = await res.text();
    expect(text).toContain('UID:2027-04-06-fajr-');
    expect(text).toContain('UID:2028-04-04-fajr-');
    expect(text).not.toContain('UID:2027-04-05-fajr-');
  });

  it('builds safe ASCII file names', () => {
    expect(downloadName(decode('loc=Reykjavík'))).toBe('aqimus-salah-reykjavik.ics');
    expect(downloadName(decode('loc=São Paulo, SP'))).toBe('aqimus-salah-sao-paulo-sp.ics');
    expect(downloadName(decode('loc=الرياض'))).toBe('aqimus-salah.ics');
    expect(downloadName(decode(''))).toBe('aqimus-salah.ics');
  });
});

describe('/preview.json', () => {
  it("returns today's name and times as JSON, with CORS for the website", async () => {
    const res = await call(`/preview.json?${TORONTO}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    const body = (await res.json()) as {
      date: string;
      name: { number: number };
      times: { fajr: string };
    };
    expect(body.date).toBe('2027-04-06');
    expect(body.name.number).toBe(96);
    expect(body.times.fajr).toMatch(/^2027-04-06T\d{2}:\d{2}:00\.000Z$/);
  });

  it('is a 400 without a location', async () => {
    const res = await call('/preview.json?loc=nowhere');
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'lat, lng and tz are required' });
  });
});

describe('routing', () => {
  it('HEAD returns headers without a body', async () => {
    const res = await call(`/feed.ics?${TORONTO}`, { method: 'HEAD' });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/calendar; charset=utf-8');
    expect(await res.text()).toBe('');
  });

  it('answers CORS preflight, rejects other methods, 404s unknown paths', async () => {
    expect((await call('/preview.json', { method: 'OPTIONS' })).status).toBe(204);
    const post = await call('/feed.ics', { method: 'POST' });
    expect(post.status).toBe(405);
    expect(post.headers.get('Allow')).toBe('GET, HEAD');
    expect((await call('/admin')).status).toBe(404);
  });
});

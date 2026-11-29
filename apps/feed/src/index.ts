import { handle } from './handler.js';

export default {
  fetch(request, _env, ctx) {
    // The one place the clock is read; everything below it is deterministic.
    return handle(request, {
      now: new Date(),
      cache: caches.default,
      waitUntil: (promise) => ctx.waitUntil(promise),
    });
  },
} satisfies ExportedHandler;

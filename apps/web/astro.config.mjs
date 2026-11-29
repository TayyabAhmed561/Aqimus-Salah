import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

export default defineConfig({
  // Replaced by the real domain via config/site.ts once one is chosen.
  site: 'https://example.org',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  vite: {
    // content/, data/ and config/ live at the repo root, shared with the feed.
    server: { fs: { allow: [repoRoot] } },
  },
});

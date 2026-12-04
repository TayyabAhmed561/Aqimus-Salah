import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { SITE } from '../../config/site.ts';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
// config/site.ts is the one place the address lives: on GitHub Pages the site
// sits under a path (/Aqimus-Salah), which becomes Astro's base.
const siteUrl = new URL(SITE.siteUrl);

export default defineConfig({
  site: siteUrl.origin,
  base: siteUrl.pathname,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  vite: {
    // content/, data/ and config/ live at the repo root, shared with the feed.
    server: { fs: { allow: [repoRoot] } },
  },
});

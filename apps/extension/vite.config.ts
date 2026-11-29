import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

export default defineConfig({
  // Extension pages load from chrome-extension://…/, so every asset path must be relative.
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    // MV3 browsers support modulepreload; the polyfill is the bundle's only fetch().
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: { newtab: 'newtab.html', options: 'options.html' },
      // One readable shared chunk for store reviewers: the prayer-time engine.
      output: {
        manualChunks: (id) =>
          id.includes('/node_modules/') || id.includes('/packages/core/') ? 'engine' : undefined,
      },
    },
  },
  server: { fs: { allow: [repoRoot] } },
});

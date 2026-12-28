import { realpathSync } from 'node:fs';
import playgamaBridge from '@playgama/bridge/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Windows editors may start in `e:\\` instead of `E:\\`, which makes Vitest load itself twice.
  root: realpathSync.native('.'),
  // Relative URLs, so the build works from any sub-folder (GitHub Pages project sites).
  base: './',
  // Puts the Bridge inside the build and loads it as the first script of the page.
  plugins: [playgamaBridge({ mode: 'local' })],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
});

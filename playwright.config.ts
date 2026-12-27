import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // Several game windows at once are heavy; keep some of the machine free.
  workers: 4,
  timeout: 45_000,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173/some/folder/', channel: 'chrome', viewport: { width: 1280, height: 720 } },
  webServer: {
    // Served from a sub-folder on purpose, like a GitHub Pages project site.
    command: 'node scripts/serve.ts dist-e2e 4173 /some/folder/',
    url: 'http://localhost:4173/some/folder/',
    reuseExistingServer: true,
  },
});

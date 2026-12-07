import { defineConfig } from 'vite';
import path from 'node:path';
import react from '@vitejs/plugin-react';

// JWST_GALLERY=<file.json> builds the site with another gallery: the e2e
// suite runs once against a 12-image fixture (npm run test:e2e:gallery) to
// prove the UI copes with whatever the monthly robot produces.
const galleryAlias = process.env.JWST_GALLERY
  ? [{ find: /^.*jwstGallery\.json$/, replacement: path.resolve(process.env.JWST_GALLERY) }]
  : [];

export default defineConfig({
  plugins: [react()],
  resolve: { alias: galleryAlias },
  server: { port: 3000 },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.js'],
    include: ['src/**/*.test.{js,jsx}', 'scripts/**/*.test.mjs'],
    coverage: {
      provider: 'v8',
      include: ['src/journey/**', 'src/three/lib/**', 'scripts/jwst/lib/**'],
      thresholds: { lines: 90 },
    },
  },
});

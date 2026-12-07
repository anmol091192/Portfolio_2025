// @ts-check
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PW_PORT || 4173);

/**
 * The server command is overridable so the very same suite can run against
 * the old CRA build (`PW_SERVER="npx --yes serve -s build -l 4173"`) and the
 * Vite build (default). That is how Phase 0 proves the migration changed
 * nothing: identical tests, identical screenshots, two build tools.
 */
const SERVER =
  process.env.PW_SERVER ||
  `./node_modules/.bin/vite build --mode e2e --outDir dist-e2e && ./node_modules/.bin/vite preview --outDir dist-e2e --port ${PORT} --strictPort`;

/**
 * The e2e build gets placeholder EmailJS values so the contact form always
 * reaches the (mocked) EmailJS endpoint, whatever the local .env holds. It is
 * built into dist-e2e so it never overwrites the real `dist`. Mode `e2e`
 * also unlocks the test-only URL hooks (`?p=`, `?freeze`, `?debug`).
 */
const E2E_ENV = {
  VITE_EMAILJS_SERVICE_ID: 'e2e_service',
  VITE_EMAILJS_TEMPLATE_ID: 'e2e_template',
  VITE_EMAILJS_PUBLIC_KEY: 'e2e_public_key',
};

export default defineConfig({
  testDir: './tests/e2e',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}-{projectName}{ext}',
  fullyParallel: true,
  // A whole run takes about a minute; a hung browser (seen once with WebKit
  // under full load) should fail the run, not stall it for a quarter-hour.
  globalTimeout: 10 * 60_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    deviceScaleFactor: 1,
  },
  webServer: {
    command: SERVER,
    url: `http://localhost:${PORT}`,
    // Never reuse: a stale server would test an old build.
    reuseExistingServer: false,
    timeout: 180_000,
    env: E2E_ENV,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        // CI machines have no GPU; Chromium only falls back to its software
        // WebGL (SwiftShader) when allowed explicitly.
        launchOptions: { args: ['--enable-unsafe-swiftshader'] },
      },
    },
    {
      // The static fallback: every Phase 2 test must still pass without WebGL.
      name: 'chromium-no-webgl',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        launchOptions: { args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] },
      },
    },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 } } },
  ],
});

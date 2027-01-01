const { randomBytes } = require('node:crypto');
const { defineConfig, devices } = require('@playwright/test');

const { API_URL, SITE_PORT, SITE_URL } = require('./settings');

// A new password for the fake accounts on every run, so none is stored anywhere.
process.env.E2E_PASSWORD ||= randomBytes(18).toString('base64url');

const vite = (script, extra) => `npm --prefix ../frontend run ${script} -- --outDir ../e2e/.site ${extra}`;

module.exports = defineConfig({
  testDir: './tests',
  // The tests share one database.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [[process.env.CI ? 'github' : 'list'], ['html', { open: 'never' }]],
  use: {
    baseURL: SITE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node server/start-backend.js',
      url: API_URL,
      reuseExistingServer: false,
      // The first run downloads MongoDB.
      timeout: 300_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    },
    {
      command: `${vite('build', '--emptyOutDir')} && ${vite('preview', `--host 127.0.0.1 --port ${SITE_PORT} --strictPort`)}`,
      url: SITE_URL,
      env: { VITE_API_URL: API_URL },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});

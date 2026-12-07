// Playwright end-to-end test settings. Run with:  npm run test:e2e
// The tests start their own local server (scripts/serve.js) on port 4173.
//
// Environment variables:
//   CI=1                      one retry per failed test, HTML report in playwright-report/
//   PW_CHROMIUM_PATH=<file>   use this Chromium instead of the one "npx playwright install"
//                             downloads (e.g. a browser installed by the system)
//   PW_TRACE=on               record a trace of every test (slower; for debugging)
'use strict';

const { defineConfig, devices } = require('@playwright/test');

const launchOptions = process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {};

module.exports = defineConfig({
    testDir: './tests/e2e',
    timeout: 60000,
    expect: { timeout: 15000 },
    fullyParallel: true,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
    use: {
        baseURL: 'http://127.0.0.1:4173/',
        trace: process.env.PW_TRACE || 'retain-on-failure',
        launchOptions
    },
    projects: [
        { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 }, launchOptions } },
        // phone emulation; only tests tagged @mobile run here
        { name: 'mobile-chromium', use: { ...devices['Pixel 7'], launchOptions }, grep: /@mobile/ }
    ],
    webServer: {
        command: 'node scripts/serve.js 4173',
        url: 'http://127.0.0.1:4173/',
        reuseExistingServer: !process.env.CI,
        timeout: 30000
    }
});

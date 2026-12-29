import { defineConfig, devices } from '@playwright/test';

// Visual regression for the design system: screenshots every Storybook story in light and dark
// and compares it with the committed baseline in visual/__screenshots__.
// Flow: `npm run storybook:build` then `npm run visual:test` (`npm run visual:update` to accept changes).
const port = 6007;

export default defineConfig({
  testDir: './visual',
  testMatch: /.*\.visual\.ts$/,
  outputDir: './visual/test-results',
  snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{arg}{ext}',
  fullyParallel: true,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'visual/report' }]] : 'list',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide' } },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  },
  webServer: {
    command: `node visual/serve-storybook.cjs ${port}`,
    url: `http://127.0.0.1:${port}/index.json`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [{ name: 'chromium' }],
});

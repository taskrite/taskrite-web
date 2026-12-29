import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

type IndexEntry = { id: string; type: 'story' | 'docs'; tags?: string[] };

// Story list comes from the built Storybook, so every new story is covered automatically.
// Tag a story with `no-visual` to opt out (e.g. animated content).
const index = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'storybook-static', 'index.json'), 'utf8')) as {
  entries: Record<string, IndexEntry>;
};
const stories = Object.values(index.entries).filter(
  entry => entry.type === 'story' && !entry.tags?.includes('no-visual'),
);

for (const story of stories) {
  for (const theme of ['light', 'dark'] as const) {
    test(`${story.id} (${theme})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`);
      await page.locator('#storybook-root').waitFor({ state: 'attached' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForLoadState('networkidle');
      await expect(page).toHaveScreenshot(`${story.id}--${theme}.png`, { fullPage: true });
    });
  }
}

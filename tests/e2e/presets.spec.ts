import { expect, focusView, openFloatingPanel, test } from './fixtures';
import type { Page } from '@playwright/test';

const hidden = (site: Page, testId: string) => site.getByTestId(testId).evaluate((el) => getComputedStyle(el).display === 'none');

test.describe('with a key', () => {
  test('a ready-made change for YouTube is saved in one click and applies at once', async ({ site, openPanel }) => {
    await site.goto('https://www.youtube.com/results?search_query=pasta');
    const panel = await openPanel();
    const presets = panel.getByTestId('presets');
    await expect(presets.getByText('Ready-made for YouTube')).toBeVisible();
    await expect(presets.locator('.preset-title')).toHaveText([
      'Hide Shorts',
      'Hide the home feed',
      'Hide recommended videos',
      'Hide end screens',
      'Hide comments',
    ]);
    // The presets come first; the user's own defaults still follow.
    await expect(panel.getByTestId('defaults')).toBeVisible();

    await presets.getByRole('button', { name: 'Add “Hide Shorts”' }).click();
    await expect.poll(() => hidden(site, 'shorts-shelf')).toBe(true);
    expect(await hidden(site, 'short-video')).toBe(true);
    expect(await hidden(site, 'guide-shorts')).toBe(true);
    expect(await hidden(site, 'video')).toBe(false);
    expect(await hidden(site, 'guide-home')).toBe(false);

    // It's an ordinary saved change now, and no longer offered.
    const row = panel.getByTestId('saved-row');
    await expect(row).toHaveCount(1);
    await expect(row.locator('.saved-name')).toHaveText('Hide Shorts');
    await expect(presets.getByRole('button', { name: 'Add “Hide Shorts”' })).toHaveCount(0);
    await row.getByRole('button', { name: 'Hide Shorts' }).click();
    await expect(row).toContainText('Ready-made by Alter');

    // Kept on every visit.
    await site.reload();
    await expect.poll(() => hidden(site, 'shorts-shelf')).toBe(true);

    // And turned off like any other change.
    await row.getByRole('switch', { name: 'Turn off Hide Shorts' }).click();
    await expect.poll(() => hidden(site, 'shorts-shelf')).toBe(false);
  });

  test('Google’s AI Overview goes, and the results stay', async ({ site, openPanel }) => {
    await site.goto('https://www.google.com/search?q=photosynthesis');
    const panel = await openPanel();
    await panel.getByTestId('presets').getByRole('button', { name: 'Add “Hide AI Overviews”' }).click();
    await expect.poll(() => hidden(site, 'ai-overview')).toBe(true);
    expect(await hidden(site, 'ai-mode-tab')).toBe(true);
    expect(await hidden(site, 'all-tab')).toBe(false);
    expect(await hidden(site, 'result')).toBe(false);
    expect(await hidden(site, 'people-also-ask')).toBe(false);
    await expect(panel.getByTestId('saved-row')).toContainText('All 3 style rules apply');
  });

  test('every X preset hides its part of the page, and posts stay', async ({ site, openPanel }) => {
    await site.goto('https://x.com/home');
    const panel = await openPanel();
    const presets = panel.getByTestId('presets');
    await expect(presets.getByText('Ready-made for X')).toBeVisible();
    const titles = ['Hide ads', 'Hide trends and news', 'Hide “Who to follow”', 'Hide Grok', 'Hide Premium upsells'];
    await expect(presets.locator('.preset-title')).toHaveText(titles);
    for (const title of titles) {
      await presets.getByRole('button', { name: `Add “${title}”` }).click();
      await expect(presets.getByRole('button', { name: `Add “${title}”` })).toHaveCount(0);
    }
    await expect(panel.getByTestId('saved-row')).toHaveCount(5);
    // The whole presets section goes once everything is added.
    await expect(presets).toHaveCount(0);

    for (const gone of ['ad-label', 'news-box', 'trends-box', 'who-box', 'premium-box', 'nav-grok', 'nav-premium', 'post-grok']) {
      await expect.poll(() => site.getByTestId(gone).isVisible(), { message: `${gone} still shows` }).toBe(false);
    }
    for (const stays of ['tweetText', 'caret', 'nav-home', 'SearchBox_Search_Input', 'relevant-box', 'footer']) {
      await expect(site.getByTestId(stays).first(), `${stays} was hidden too`).toBeVisible();
    }
  });

  test('sites without presets show no such section', async ({ panel }) => {
    await expect(panel.getByTestId('defaults')).toBeVisible();
    await expect(panel.getByTestId('presets')).toHaveCount(0);
  });
});

test.describe('without a key', () => {
  test.use({ hasKey: false });

  test('presets work, and the panel says how to describe your own changes', async ({ site, openPanel }) => {
    await site.goto('https://www.youtube.com/results?search_query=pasta');
    const panel = await openPanel();
    await expect(panel.getByTestId('key-card')).toContainText('Describe your own changes');
    // Nothing that needs Claude: no message box, no defaults.
    await expect(panel.getByLabel('Describe a change')).toHaveCount(0);
    await expect(panel.getByTestId('defaults')).toHaveCount(0);

    await panel.getByRole('button', { name: 'Add “Hide Shorts”' }).click();
    await expect.poll(() => hidden(site, 'shorts-shelf')).toBe(true);
    await expect(panel.getByTestId('saved-row')).toHaveCount(1);
  });

  test('the built-in reader view and dark mode are offered on any site', async ({ site, serviceWorker }) => {
    await site.goto('https://alter.test/article');
    // They depend on what the page holds, which Alter reads once it's on the page, as the floating panel is.
    const panel = await openFloatingPanel(site, serviceWorker);
    const builtIns = panel.getByTestId('built-in-presets');
    await expect(builtIns.locator('.preset-title')).toHaveText(['Dark mode', 'Reader view']);
    await expect(panel.getByTestId('presets')).toHaveCount(0);

    await builtIns.getByRole('button', { name: 'Add “Reader view”' }).click();
    await expect.poll(async () => (await focusView(site)).text).toContain('River Path Opens to Walkers and Cyclists');
    await expect(builtIns.locator('.preset-title')).toHaveText(['Dark mode']);
  });

  test('adding a key brings the message box', async ({ openPanel }) => {
    const panel = await openPanel();
    await panel.getByLabel('Anthropic API key').fill('sk-ant-a-real-looking-key');
    await expect(panel.getByRole('button', { name: 'Save' })).toBeDisabled();
    await panel.getByRole('checkbox', { name: /I agree to share/ }).check();
    await panel.getByRole('button', { name: 'Save' }).click();
    await expect(panel.getByLabel('Describe a change')).toBeVisible();
    await expect(panel.getByTestId('key-card')).toHaveCount(0);
    await expect(panel.getByTestId('defaults')).toBeVisible();
  });
});

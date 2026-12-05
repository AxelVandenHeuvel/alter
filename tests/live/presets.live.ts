import { expect, test, type Page } from '@playwright/test';
import { presetById } from '../../src/lib/presets';

/**
 * Do the presets still work on the real sites? YouTube, Google, and X change their pages often, and a
 * preset that stops matching quietly does nothing. Run before each release: `npm run check:presets`.
 *
 * Each case opens a real page, checks the thing the preset hides is there (written independently of
 * the preset's own selectors where possible), applies the preset's CSS, and checks it's gone while the
 * page's main content stays. When the site doesn't show the thing at all (Google shows AI Overviews
 * only for some searches and places), the case is skipped rather than passed.
 */
interface Case {
  preset: string;
  url: string;
  /** What the preset should hide. Every match must be hidden afterwards. */
  target: string;
  /** What must still show afterwards. */
  keep: string;
  /** Do something first, like scrolling to load more of the page. */
  prepare?: (page: Page) => Promise<void>;
}

const YOUTUBE_SEARCH = 'https://www.youtube.com/results?search_query=pasta+recipe&hl=en&gl=US';
const YOUTUBE_WATCH = 'https://www.youtube.com/watch?v=UYhKDweME3A&hl=en&gl=US';
const GOOGLE_SEARCH = 'https://www.google.com/search?q=how+does+photosynthesis+work&hl=en&gl=us';

const scrollDown = async (page: Page) => {
  await page.mouse.wheel(0, 2500);
  await page.waitForTimeout(1500);
  await page.mouse.wheel(0, -2500);
};

const cases: Case[] = [
  { preset: 'youtube-shorts', url: YOUTUBE_SEARCH, target: 'ytd-search a[href^="/shorts/"]', keep: 'ytd-video-renderer:not(:has(a[href^="/shorts/"]))', prepare: scrollDown },
  { preset: 'youtube-shorts', url: YOUTUBE_SEARCH, target: 'ytd-mini-guide-entry-renderer a[href="/shorts/"]', keep: 'ytd-mini-guide-entry-renderer a[href="/"]' },
  { preset: 'youtube-home-feed', url: 'https://www.youtube.com/?hl=en&gl=US', target: 'ytd-browse[page-subtype="home"] ytd-rich-grid-renderer', keep: 'ytd-masthead' },
  { preset: 'youtube-related', url: YOUTUBE_WATCH, target: 'ytd-watch-next-secondary-results-renderer', keep: '#movie_player' },
  { preset: 'youtube-comments', url: YOUTUBE_WATCH, target: 'ytd-comments', keep: '#movie_player', prepare: scrollDown },
  { preset: 'google-ai-overviews', url: GOOGLE_SEARCH, target: '[data-aioc]', keep: '#rso h3' },
  { preset: 'google-ai-overviews', url: GOOGLE_SEARCH, target: '[role="navigation"] a[href*="udm=50"]', keep: '#rso h3' },
  { preset: 'google-people-also-ask', url: GOOGLE_SEARCH, target: '[data-initq]', keep: '#rso h3' },
];

const visible = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) => els.filter((el) => el.checkVisibility()).length);

for (const c of cases) {
  test(`${c.preset} hides ${c.target}`, async ({ page }) => {
    const preset = presetById(c.preset);
    expect(preset, `no preset ${c.preset}`).toBeDefined();
    await page.goto(c.url, { waitUntil: 'domcontentloaded' });
    // Google answers automated browsers with a "confirm you're not a robot" page. Alter doesn't get
    // around that; check Google's presets by hand in a normal browser instead.
    test.skip(new URL(page.url()).pathname === '/sorry/index', 'Google asked to confirm a person is searching; check by hand');
    await page.locator(c.keep).first().waitFor({ timeout: 20_000 });
    await c.prepare?.(page);
    // Parts of these pages load late.
    await page
      .locator(c.target)
      .first()
      .waitFor({ timeout: 10_000 })
      .catch(() => undefined);

    const before = await visible(page, c.target);
    test.skip(before === 0, `The page didn't show ${c.target} this time`);

    await page.addStyleTag({ content: preset!.content.css });
    expect(await visible(page, c.target), `${c.target} still shows`).toBe(0);
    expect(await visible(page, c.keep), `${c.keep} was hidden too`).toBeGreaterThan(0);
  });
}

// Checked by hand rather than here:
// - End screens appear only in a video's last seconds, after any ad: open a video, jump to the end,
//   and confirm no cards or video wall appear.
// - The home feed is empty when signed out: sign in, open youtube.com, and confirm no videos show.
// - X shows its timeline and sidebar only when signed in: sign in, open x.com/home, add each X preset,
//   and confirm the ads, trends and news, Who to follow, Grok, and Premium prompts go while posts stay.

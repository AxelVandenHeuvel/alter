import type { Page } from '@playwright/test';
import { ARTICLE_HTML, expect, focusView, RECIPE_HTML, setRules, SITE_HTML, test } from './fixtures';

/** The sum of the page background's red, green, and blue: about 765 for white, under 150 when dark. */
const backgroundSum = (site: Page) =>
  site.evaluate(() => {
    const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g)!.map(Number);
    return r! + g! + b!;
  });

/** Dark Reader's own styles are on the page (Alter's carry the same class, so they're left out). */
const darkEngineRunning = (site: Page) => site.evaluate(() => document.querySelectorAll('style.darkreader:not(.alter-style)').length > 0);

test('dark mode everywhere darkens a site with nothing saved, and can be turned off there alone', async ({ site, openPanel }) => {
  const panel = await openPanel();
  await panel.getByRole('button', { name: 'Settings' }).click();
  const section = panel.getByTestId('rules-settings');
  await expect(section.locator('.rule-title')).toHaveText([
    'Dark mode everywhere',
    'Recipe view on recipe pages',
    'Reader view on articles',
    'Hide pop-ups everywhere',
  ]);
  await section.getByRole('switch', { name: 'Turn on Dark mode everywhere' }).click();

  // The tab was open before the rule: it gets it without a reload, and keeps it on the next visit.
  await expect.poll(() => backgroundSum(site)).toBeLessThan(150);
  await site.reload();
  await expect.poll(() => backgroundSum(site)).toBeLessThan(150);

  await panel.getByRole('button', { name: 'Back' }).click();
  const rules = panel.getByTestId('site-rules');
  await expect(rules.getByTestId('site-rule')).toHaveCount(1);
  await expect(rules.getByTestId('site-rule')).toContainText('Dark mode everywhere');
  await expect(rules.getByTestId('site-rule')).toContainText('On');

  await rules.getByRole('switch', { name: 'Turn off Dark mode everywhere on alter.test' }).click();
  await expect.poll(() => backgroundSum(site)).toBeGreaterThan(700);
  await expect(rules.getByTestId('site-rule')).toContainText('Turned off on this site');
  await expect(rules.locator('.count')).toHaveText('0/1 on');

  // Settings lists the site it's off on, and turns it back on there.
  await panel.getByRole('button', { name: 'Settings' }).click();
  await section.getByRole('button', { name: 'Turn Dark mode everywhere back on on alter.test' }).click();
  await expect.poll(() => backgroundSum(site)).toBeLessThan(150);
  await expect(section.getByRole('button', { name: /back on on alter\.test/ })).toHaveCount(0);

  // And off everywhere.
  await section.getByRole('switch', { name: 'Turn off Dark mode everywhere' }).click();
  await expect.poll(() => backgroundSum(site)).toBeGreaterThan(700);
});

test('dark mode everywhere leaves sites that are dark already as they are', async ({ site, serviceWorker, openPanel }) => {
  await setRules(serviceWorker, [{ kind: 'every-page', action: 'dark-mode' }]);
  await site.goto('https://alter.test/dark');
  const panel = await openPanel();
  await expect(panel.getByTestId('site-rule')).toContainText('Not needed: this site is dark already');
  expect(await darkEngineRunning(site)).toBe(false);
  // The site's own colors, untouched: #202124.
  expect(await backgroundSum(site)).toBe(32 + 33 + 36);
});

test('the reader view opens on articles, and only there', async ({ site, serviceWorker }) => {
  await setRules(serviceWorker, [{ kind: 'article', action: 'reader-view' }]);
  await site.goto('https://alter.test/article');
  await expect.poll(async () => (await focusView(site)).text).toContain('River Path Opens to Walkers and Cyclists');

  await site.goto('https://alter.test/');
  await site.waitForTimeout(1500);
  expect((await focusView(site)).count).toBe(0);
});

test('a recipe page gets the recipe view, even with the reader view on too', async ({ site, serviceWorker }) => {
  await setRules(serviceWorker, [{ kind: 'recipe', action: 'recipe-view' }, { kind: 'article', action: 'reader-view' }]);
  await site.goto('https://alter.test/recipe');
  await expect.poll(async () => (await focusView(site)).text).toContain('Ingredients');
  // Not on the article page: the recipe rule doesn't fall back to the reader view, and the reader rule takes it.
  await site.goto('https://alter.test/article');
  await expect.poll(async () => (await focusView(site)).text).toContain('River Path Opens');
});

/**
 * Serve `html` at `path` with a script at the top of its body that holds the rest of the page back
 * until the returned function is called, like the ads and trackers that slow down real recipe sites.
 */
async function slowPage(site: Page, path: string, html: string): Promise<() => void> {
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await site.context().route('https://alter.test/slow.js', async (route) => {
    await held;
    await route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  });
  await site.context().route(`https://alter.test${path}`, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: html.replace(/<body([^>]*)>/, '<body$1><script src="/slow.js"></script>') }),
  );
  return release;
}

test('the recipe view opens as soon as the recipe arrives, before the rest of the page has loaded', async ({ site, serviceWorker }) => {
  await setRules(serviceWorker, [{ kind: 'recipe', action: 'recipe-view' }, { kind: 'article', action: 'reader-view' }]);
  const release = await slowPage(site, '/slow-recipe', RECIPE_HTML);
  await site.goto('https://alter.test/slow-recipe', { waitUntil: 'commit' });
  await expect.poll(async () => (await focusView(site)).text).toContain('Ingredients');
  expect(await site.evaluate(() => document.readyState)).toBe('loading');

  // Once the page is in, the view stays on top of it, where the reader left it.
  release();
  await site.waitForLoadState('domcontentloaded');
  expect(await site.evaluate(() => document.documentElement.lastElementChild?.hasAttribute('data-alter-focus'))).toBe(true);
  expect((await focusView(site)).count).toBe(1);
});

test('while an article loads, a note says the reader view is on its way', async ({ site, serviceWorker, openPanel }) => {
  await setRules(serviceWorker, [{ kind: 'article', action: 'reader-view' }]);
  const release = await slowPage(site, '/slow-article', ARTICLE_HTML);
  await site.goto('https://alter.test/slow-article', { waitUntil: 'commit' });
  await expect.poll(async () => (await focusView(site)).text).toBe('Opening reader view…');
  const panel = await openPanel();
  await expect(panel.getByTestId('site-rule')).toContainText('Opening once the page has loaded');

  release();
  await expect.poll(async () => (await focusView(site)).text).toContain('River Path Opens to Walkers and Cyclists');
  expect((await focusView(site)).text).not.toContain('Opening reader view');
  await expect(panel.getByTestId('site-rule')).toContainText('On');
});

test('reduce motion stops transitions and animations, and a site’s own change still wins', async ({ site, serviceWorker, openPanel }) => {
  await setRules(serviceWorker, [{ kind: 'every-page', action: 'reduce-motion' }]);
  await site.reload();
  await expect.poll(() => site.evaluate(() => getComputedStyle(document.body).transitionDuration)).toBe('0.001s');
  const panel = await openPanel();
  await expect(panel.getByTestId('site-rule')).toContainText('Reduce motion everywhere');

  // Pausing all changes pauses the rules too.
  await panel.getByRole('button', { name: 'Settings' }).click();
  await panel.getByRole('switch', { name: 'Pause all changes' }).click();
  await expect.poll(() => site.evaluate(() => getComputedStyle(document.body).transitionDuration)).toBe('0s');
});

/** Serve a page of Alter's test site at `path`. */
async function page(site: Page, path: string, html: string): Promise<void> {
  await site.context().route(`https://alter.test${path.split('?')[0]}*`, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: html }));
}

const visible = (site: Page, selector: string) => site.evaluate((s) => document.querySelector(s)!.getClientRects().length > 0, selector);

test('a rule made in Settings: hide comments on articles, then remove it', async ({ site, openPanel }) => {
  await page(site, '/story', ARTICLE_HTML.replace('</main>', '</main><section id="comments"><h2>42 comments</h2></section>'));
  await page(site, '/forum', `<!doctype html><html><head>${'<script type="application/ld+json">{"@type":"DiscussionForumPosting"}</script>'}</head><body><section id="comments">Replies</section></body></html>`);
  await site.goto('https://alter.test/story');
  const panel = await openPanel();
  await panel.getByRole('button', { name: 'Settings' }).click();
  const builder = panel.getByTestId('rule-builder');
  await builder.getByLabel('Kind of page').selectOption('Articles');
  // Only what makes sense on articles, and not what's there already.
  const actions = await builder.getByLabel('Action').locator('option').allTextContents();
  expect(actions).toContain('Hide comments');
  expect(actions).not.toContain('Reader view');
  expect(actions).not.toContain('Recipe view');
  await builder.getByLabel('Action').selectOption('Hide comments');
  await builder.getByRole('button', { name: 'Add' }).click();

  const section = panel.getByTestId('rules-settings');
  await expect(section.locator('.rule-title').last()).toHaveText('Hide comments on articles');
  await expect(section.getByRole('switch', { name: 'Turn off Hide comments on articles' })).toBeVisible();
  await expect.poll(() => visible(site, '#comments')).toBe(false);

  // Not on a page that isn't an article.
  await site.goto('https://alter.test/forum');
  await site.waitForTimeout(1500);
  expect(await visible(site, '#comments')).toBe(true);

  await site.goto('https://alter.test/story');
  await expect.poll(() => visible(site, '#comments')).toBe(false);
  await section.getByRole('button', { name: 'Remove Hide comments on articles' }).click();
  await expect(section.locator('.rule-title')).not.toContainText(['Hide comments on articles']);
  await expect.poll(() => visible(site, '#comments')).toBe(true);
});

test('stop autoplay pauses a video that starts on its own, and lets you play it', async ({ site, serviceWorker }) => {
  await setRules(serviceWorker, [{ kind: 'every-page', action: 'stop-autoplay' }]);
  await page(
    site,
    '/clip',
    `<!doctype html><html><body><video width="320" height="180" muted></video><button onclick="document.querySelector('video').play()">Play</button>
    <script>addEventListener('load', () => setTimeout(() => document.querySelector('video').play(), 300));</script></body></html>`,
  );
  await site.goto('https://alter.test/clip');
  await site.waitForTimeout(800);
  expect(await site.evaluate(() => document.querySelector('video')!.paused)).toBe(true);
  await site.getByRole('button', { name: 'Play' }).click();
  expect(await site.evaluate(() => document.querySelector('video')!.paused)).toBe(false);
});

test('a rule for search results: larger text where the search box shows what was searched for', async ({ site, serviceWorker }) => {
  await setRules(serviceWorker, [{ kind: 'search', action: 'larger-text' }]);
  await page(site, '/search', '<!doctype html><html><body><form><input name="q" value="desk lamps"></form><p>Results</p></body></html>');
  const zoom = () => site.evaluate(() => getComputedStyle(document.body).zoom);
  await site.goto('https://alter.test/search?q=desk+lamps');
  await expect.poll(zoom).toBe('1.15');
  await site.goto('https://alter.test/');
  await site.waitForTimeout(1500);
  expect(await zoom()).toBe('1');
});

test('a rule for product pages: hide pop-ups on a shop, not elsewhere', async ({ site, serviceWorker }) => {
  await setRules(serviceWorker, [{ kind: 'product', action: 'hide-popups' }]);
  const banner = '<div id="onetrust-consent-sdk">We use cookies</div>';
  await page(site, '/lamp', `<!doctype html><html><head><meta property="og:type" content="product"></head><body>${banner}<h1>Lamp</h1></body></html>`);
  await page(site, '/about', SITE_HTML.replace('<body', `<body`).replace('</body>', `${banner}</body>`));
  await site.goto('https://alter.test/lamp');
  await expect.poll(() => visible(site, '#onetrust-consent-sdk')).toBe(false);
  await site.goto('https://alter.test/about');
  await site.waitForTimeout(1500);
  expect(await visible(site, '#onetrust-consent-sdk')).toBe(true);
});

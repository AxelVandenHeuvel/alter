import { afterEach, describe, expect, it, vi } from 'vitest';
import { declaresArticle, detectPageKind, RuleRunner, type RuleLayer } from '../../src/content/rules';
import { checkCss } from '../../src/lib/css-safety';
import { DARK_MODE_OFF, effectiveContent, FOCUS_OFF, type Patch } from '../../src/lib/patches';
import {
  action,
  ACTIONS,
  actionsFor,
  anyRuleOn,
  applicableRules,
  cleanRuleSettings,
  PAGE_KINDS,
  ruleId,
  rulesExceptedOn,
  rulesOnSite,
  ruleTitle,
  STARTER_RULES,
  withRuleAdded,
  withRuleEnabled,
  withRuleOnSite,
  withRuleRemoved,
  type ActionId,
  type PageKindId,
  type Rule,
  type RuleSettings,
} from '../../src/lib/rules';

function load(html: string, href = 'https://site.test/'): Document {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  Object.defineProperty(doc, 'location', { get: () => ({ href }) });
  return doc;
}

const ldJson = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
const words = (n: number) => `<article><h1>Story</h1>${'<p>' + 'word '.repeat(n) + '</p>'}</article>`;
const RECIPE = ldJson({ '@type': 'Recipe', name: 'Soup', recipeIngredient: ['Water'], recipeInstructions: ['Boil.'] });

const rule = (kind: PageKindId, act: ActionId, except: string[] = []): Rule => ({ kind, action: act, enabled: true, except });
const ids = (rules: Rule[]) => rules.map(ruleId);

describe('the actions', () => {
  it('each have a short description and safe CSS, and fit the kinds of page they name', () => {
    expect(new Set(ACTIONS.map((a) => a.id)).size).toBe(ACTIONS.length);
    for (const a of ACTIONS) {
      expect(a.description.length).toBeLessThanOrEqual(46);
      expect(a.description).not.toMatch(/\.$/);
      expect(checkCss(a.content.css).problems).toEqual([]);
      for (const kind of a.kinds ?? []) expect(PAGE_KINDS.map((k) => k.id)).toContain(kind);
    }
  });

  it('offers the reading views only where they make sense, and no hiding comments on a forum', () => {
    expect(actionsFor('recipe').map((a) => a.id)).toContain('recipe-view');
    expect(actionsFor('recipe').map((a) => a.id)).not.toContain('reader-view');
    expect(actionsFor('every-page').map((a) => a.id)).not.toContain('reader-view');
    expect(actionsFor('forum').map((a) => a.id)).not.toContain('hide-comments');
    expect(actionsFor('video').map((a) => a.id)).toContain('stop-autoplay');
  });

  it('names a rule by its action and kind of page', () => {
    expect(ruleTitle(rule('every-page', 'dark-mode'))).toBe('Dark mode everywhere');
    expect(ruleTitle(rule('recipe', 'recipe-view'))).toBe('Recipe view on recipe pages');
    expect(ruleTitle(rule('forum', 'larger-text'))).toBe('Larger text on forums');
  });
});

describe('cleanRuleSettings', () => {
  it('starts with the suggested rules, which are all ones Alter can apply', () => {
    expect(cleanRuleSettings(undefined)).toEqual(STARTER_RULES);
    expect(cleanRuleSettings('nonsense')).toEqual(STARTER_RULES);
    expect(cleanRuleSettings(STARTER_RULES)).toEqual(STARTER_RULES);
  });

  it('keeps only rules Alter can apply, each once, with well-formed values', () => {
    expect(
      cleanRuleSettings([
        { kind: 'every-page', action: 'dark-mode', enabled: true, except: ['a.test', 'a.test', '', 3] },
        { kind: 'article', action: 'reader-view', enabled: 'yes' },
        { kind: 'article', action: 'reader-view', enabled: true },
        { kind: 'every-page', action: 'reader-view', enabled: true },
        { kind: 'gallery', action: 'dark-mode', enabled: true },
        null,
      ]),
    ).toEqual([rule('every-page', 'dark-mode', ['a.test']), { ...rule('article', 'reader-view'), enabled: false }]);
    expect(cleanRuleSettings([])).toEqual([]);
  });
});

describe('which rules apply', () => {
  const settings: RuleSettings = [
    rule('every-page', 'dark-mode', ['dark.test']),
    rule('article', 'reader-view'),
    rule('recipe', 'recipe-view'),
    rule('video', 'stop-autoplay'),
    { ...rule('every-page', 'reduce-motion'), enabled: false },
  ];

  it('leaves out rules that are off, and rules turned off on the site', () => {
    expect(anyRuleOn(settings)).toBe(true);
    expect(anyRuleOn([{ ...rule('article', 'reader-view'), enabled: false }])).toBe(false);
    expect(ids(rulesOnSite(settings, 'news.test'))).toEqual(['every-page:dark-mode', 'article:reader-view', 'recipe:recipe-view', 'video:stop-autoplay']);
    expect(ids(rulesOnSite(settings, 'dark.test'))).toEqual(['article:reader-view', 'recipe:recipe-view', 'video:stop-autoplay']);
    expect(ids(rulesExceptedOn(settings, 'dark.test'))).toEqual(['every-page:dark-mode']);
  });

  it('waits for the kind of page before rules for a kind', () => {
    const onSite = rulesOnSite(settings, 'news.test');
    expect(ids(applicableRules(onSite, {}))).toEqual(['every-page:dark-mode']);
    expect(ids(applicableRules(onSite, { article: false, video: false }))).toEqual(['every-page:dark-mode']);
    expect(ids(applicableRules(onSite, { article: true, video: true }))).toEqual(['every-page:dark-mode', 'article:reader-view', 'video:stop-autoplay']);
  });

  it('gives a recipe page the recipe view, not the reader view too', () => {
    const onSite = rulesOnSite(settings, 'food.test');
    expect(ids(applicableRules(onSite, { article: true, recipe: true }))).toEqual(['every-page:dark-mode', 'recipe:recipe-view']);
    const readerOnly = [rule('article', 'reader-view')];
    expect(ids(applicableRules(readerOnly, { article: true, recipe: true }))).toEqual(['article:reader-view']);
  });
});

describe('changing rules', () => {
  it('adds a rule on, at the end, and turns one that is there already on instead of adding it twice', () => {
    let rules: RuleSettings = [{ ...rule('every-page', 'dark-mode'), enabled: false }];
    rules = withRuleAdded(rules, 'video', 'stop-autoplay');
    rules = withRuleAdded(rules, 'every-page', 'dark-mode');
    expect(rules).toEqual([rule('every-page', 'dark-mode'), rule('video', 'stop-autoplay')]);
    expect(withRuleRemoved(rules, 'every-page:dark-mode')).toEqual([rule('video', 'stop-autoplay')]);
  });

  it('turns a rule on and off everywhere, keeping the sites it is off on', () => {
    const off = withRuleOnSite([rule('every-page', 'dark-mode')], 'every-page:dark-mode', 'b.test', false);
    expect(off).toEqual([rule('every-page', 'dark-mode', ['b.test'])]);
    expect(withRuleEnabled(off, 'every-page:dark-mode', false)).toEqual([{ ...rule('every-page', 'dark-mode', ['b.test']), enabled: false }]);
  });

  it('turns a rule off and back on for one site', () => {
    let rules: RuleSettings = [rule('article', 'reader-view')];
    rules = withRuleOnSite(rules, 'article:reader-view', 'z.test', false);
    rules = withRuleOnSite(rules, 'article:reader-view', 'a.test', false);
    rules = withRuleOnSite(rules, 'article:reader-view', 'a.test', false);
    expect(rules[0]!.except).toEqual(['a.test', 'z.test']);
    expect(withRuleOnSite(rules, 'article:reader-view', 'z.test', true)[0]!.except).toEqual(['a.test']);
  });
});

describe('effectiveContent with rules', () => {
  const own: Patch = {
    id: 'own',
    hostname: 'a.test',
    title: 'Sepia',
    summary: '',
    intent: 'sepia dark mode',
    css: 'p { color: red }',
    darkMode: { enabled: true, brightness: 90, contrast: 100, sepia: 40 },
    focus: FOCUS_OFF,
    js: '',
    enabled: true,
    model: 'claude-haiku-5-5',
    createdAt: 1,
  };
  const dark = { id: 'rule:every-page:dark-mode', content: action('dark-mode').content };
  const motion = { id: 'rule:every-page:reduce-motion', content: action('reduce-motion').content };

  it('puts rules first, so the site’s own changes win', () => {
    const result = effectiveContent([own], null, null, [dark, motion]);
    expect(result.styles.map((s) => s.id)).toEqual(['rule:every-page:reduce-motion', 'own']);
    expect(result.darkMode).toEqual(own.darkMode);
  });

  it('applies a rule on its own', () => {
    expect(effectiveContent([], null, null, [dark]).darkMode.enabled).toBe(true);
    expect(effectiveContent([], null, null, []).darkMode).toEqual(DARK_MODE_OFF);
  });
});

describe('declaresArticle', () => {
  it.each([
    ['JSON-LD', ldJson({ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: 'x' })],
    ['JSON-LD in a graph', ldJson({ '@graph': [{ '@type': 'WebPage' }, { '@type': ['BlogPosting'] }] })],
    ['microdata', '<div itemscope itemtype="https://schema.org/Article"></div>'],
    ['Open Graph', '<meta property="og:type" content="article">'],
  ])('reads %s', (_, head) => {
    expect(declaresArticle(load(`<head>${head}</head><body></body>`))).toBe(true);
  });

  it.each([
    ['a product', ldJson({ '@type': 'Product', name: 'Lamp' })],
    ['a website', '<meta property="og:type" content="website">'],
    ['broken JSON-LD', '<script type="application/ld+json">{ not json</script>'],
    ['nothing', ''],
  ])('does not count %s', (_, head) => {
    expect(declaresArticle(load(`<head>${head}</head><body></body>`))).toBe(false);
  });
});

describe('detectPageKind', () => {
  it('needs an article’s worth of text on a page that says it is an article', () => {
    const head = '<meta property="og:type" content="article">';
    expect(detectPageKind(load(`<head>${head}</head><body>${words(400)}</body>`))).toEqual({ article: true, recipe: false });
    expect(detectPageKind(load(`<head>${head}</head><body>${words(60)}</body>`))).toEqual({ article: false, recipe: false });
    expect(detectPageKind(load(`<head></head><body>${words(400)}</body>`))).toEqual({ article: false, recipe: false });
  });

  it('sees a recipe page, and doesn’t count it as an article', () => {
    expect(detectPageKind(load(`<head>${RECIPE}</head><body>${words(400)}</body>`))).toEqual({ article: false, recipe: true });
  });

  it('only looks for the kinds asked about', () => {
    expect(detectPageKind(load(`<head>${RECIPE}</head><body></body>`), ['product'])).toEqual({ product: false });
  });

  it.each([
    ['JSON-LD', ldJson({ '@context': 'https://schema.org', '@type': 'Product', name: 'Lamp', offers: { price: 20 } })],
    ['Open Graph', '<meta property="og:type" content="product">'],
    ['Amazon’s own page', '<span id="productTitle">Lamp</span>'],
  ])('sees a product page by %s', (_, html) => {
    expect(detectPageKind(load(`<head></head><body>${html}</body>`), ['product'])).toEqual({ product: true });
  });

  it('sees a video page that says so', () => {
    expect(detectPageKind(load('<head><meta property="og:type" content="video.other"></head><body></body>'), ['video'])).toEqual({ video: true });
    expect(detectPageKind(load('<head></head><body><video></video></body>'), ['video'])).toEqual({ video: false });
  });

  it('sees search results by the search box showing what the address says was searched for', () => {
    const results = load('<body><form><input name="q" value="Desk  lamps"></form></body>', 'https://shop.test/find?q=desk+lamps&page=2');
    expect(detectPageKind(results, ['search'])).toEqual({ search: true });
    const google = load('<body><textarea name="q">weather</textarea></body>', 'https://google.test/search?q=weather');
    expect(detectPageKind(google, ['search'])).toEqual({ search: true });
    const elsewhere = load('<body><input name="q" value=""></body>', 'https://shop.test/lamps?sort=price');
    expect(detectPageKind(elsewhere, ['search'])).toEqual({ search: false });
    const declared = load(`<head>${ldJson({ '@type': 'SearchResultsPage' })}</head><body></body>`);
    expect(detectPageKind(declared, ['search'])).toEqual({ search: true });
  });

  it.each([
    ['JSON-LD', ldJson({ '@type': 'DiscussionForumPosting', headline: 'Help' })],
    ['Q&A microdata', '<div itemscope itemtype="https://schema.org/QAPage"></div>'],
    ['a Reddit thread', '<shreddit-post></shreddit-post><shreddit-comment-tree></shreddit-comment-tree>'],
    ['a Hacker News thread', '<table class="comment-tree"></table>'],
  ])('sees a forum thread by %s', (_, html) => {
    expect(detectPageKind(load(`<head></head><body>${html}</body>`), ['forum'])).toEqual({ forum: true });
  });
});

describe('RuleRunner', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('applies rules for every page at once, and only those that are on for the site', () => {
    const seen: RuleLayer[][] = [];
    const runner = new RuleRunner(document, 'a.test', (layers) => seen.push(layers));
    runner.set([rule('every-page', 'reduce-motion'), { ...rule('every-page', 'dark-mode'), enabled: false }]);
    expect(seen.at(-1)!.map((l) => l.id)).toEqual(['rule:every-page:reduce-motion']);
    expect(runner.state).toEqual({ 'every-page:reduce-motion': 'on' });

    runner.set([rule('every-page', 'reduce-motion', ['a.test'])]);
    expect(seen.at(-1)).toEqual([]);
    runner.destroy();
  });

  it('only reports a change when the rules applying change', () => {
    const onChange = vi.fn();
    const runner = new RuleRunner(document, 'a.test', onChange);
    const rules = [rule('every-page', 'reduce-motion')];
    runner.set(rules);
    runner.set(rules);
    expect(onChange).toHaveBeenCalledTimes(1);
    runner.destroy();
  });

  it('hands over what a rule does beyond styles', () => {
    const seen: RuleLayer[][] = [];
    const runner = new RuleRunner(document, 'a.test', (layers) => seen.push(layers));
    runner.set([rule('every-page', 'stop-autoplay')]);
    expect(seen.at(-1)).toEqual([{ id: 'rule:every-page:stop-autoplay', content: action('stop-autoplay').content, behavior: 'stop-autoplay' }]);
    runner.destroy();
  });

  it('looks for a kind of page added after the page was looked at', () => {
    const doc = load(`<head>${ldJson({ '@type': 'Product', name: 'Lamp' })}</head><body></body>`);
    const seen: RuleLayer[][] = [];
    const runner = new RuleRunner(doc, 'shop.test', (layers) => seen.push(layers));
    runner.set([rule('every-page', 'reduce-motion')]);
    runner.set([rule('every-page', 'reduce-motion'), rule('product', 'hide-popups')]);
    expect(seen.at(-1)!.map((l) => l.id)).toEqual(['rule:every-page:reduce-motion', 'rule:product:hide-popups']);
    runner.destroy();
  });

  it('says the reader view is on its way while a page that says it is an article loads, and stops if it never is one', () => {
    vi.useFakeTimers();
    const doc = load(`<head><meta property="og:type" content="article"></head><body>${words(60)}</body>`);
    const waiting: (string | null)[] = [];
    const runner = new RuleRunner(doc, 'news.test', (_, view) => waiting.push(view));
    runner.set([rule('article', 'reader-view')]);
    expect(waiting.at(-1)).toBe('reader');
    expect(runner.state).toEqual({ 'article:reader-view': 'waiting' });

    // Too short to be an article, however long it's given.
    vi.advanceTimersByTime(5000);
    expect(waiting.at(-1)).toBeNull();
    expect(runner.state).toEqual({});
    runner.destroy();
  });

  it('shows the recipe view on a recipe page, only that view, and stops when the site moves to another page', () => {
    vi.useFakeTimers();
    let href = 'https://food.test/soup';
    const doc = new DOMParser().parseFromString(`<head>${RECIPE}</head><body>${words(400)}</body>`, 'text/html');
    Object.defineProperty(doc, 'location', { get: () => ({ href }) });
    const seen: RuleLayer[][] = [];
    const runner = new RuleRunner(doc, 'food.test', (layers) => seen.push(layers));
    runner.set([rule('recipe', 'recipe-view'), rule('article', 'reader-view')]);
    const layer = seen.at(-1)!;
    expect(layer.map((l) => l.id)).toEqual(['rule:recipe:recipe-view']);
    expect(layer[0]!.content.focus).toEqual({ mode: 'recipe', theme: 'auto', textSize: 'normal', exact: true });

    // A single-page app moves to a page that isn't a recipe.
    doc.head.innerHTML = '';
    doc.body.innerHTML = '<p>Home</p>';
    href = 'https://food.test/';
    vi.advanceTimersByTime(600);
    expect(seen.at(-1)).toEqual([]);
    expect(runner.state).toEqual({});
    runner.destroy();
  });
});

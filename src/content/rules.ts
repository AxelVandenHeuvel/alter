import type { StyleContent } from '../lib/patches';
import {
  applicableRules,
  ARTICLE_WORDS,
  action,
  kindsNeeded,
  ruleId,
  ruleLayerId,
  rulesOnSite,
  type DetectedKind,
  type PageKinds,
  type RuleBehavior,
  type RuleSettings,
} from '../lib/rules';
import { luminance, parseColor } from './dom-utils';
import { extractArticle, extractRecipe } from './focus/extract';
import { visibleBackground } from './inspect';

/** The schema.org types that mean a page is an article (https://schema.org/Article and its kinds). */
const ARTICLE_TYPES = [
  'Article',
  'NewsArticle',
  'AnalysisNewsArticle',
  'BackgroundNewsArticle',
  'OpinionNewsArticle',
  'ReportageNewsArticle',
  'ReviewNewsArticle',
  'BlogPosting',
  'Report',
  'ScholarlyArticle',
  'TechArticle',
];
const PRODUCT_TYPES = ['Product', 'ProductGroup', 'IndividualProduct', 'ProductModel'];
const FORUM_TYPES = ['DiscussionForumPosting', 'QAPage'];

/** Below this, a page's own background counts as dark (the same line the panel uses for dark mode). */
const DARK_LUMINANCE = 0.2;

/** Content often renders after load; look again a few times before deciding a page isn't a kind. */
const RETRY_DELAYS_MS = [1000, 3000];
const NAVIGATION_POLL_MS = 500;

/** A video at least this share of the window's width is what the page is about. */
const MAIN_VIDEO_SHARE = 0.5;

function typesIn(value: unknown, out: Set<string>, depth = 0): void {
  if (depth > 6 || value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) typesIn(item, out, depth + 1);
    return;
  }
  const node = value as Record<string, unknown>;
  const type = node['@type'];
  for (const t of Array.isArray(type) ? type : [type]) if (typeof t === 'string') out.add(t.toLowerCase().replace(/^schema:/, ''));
  for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage']) if (key in node) typesIn(node[key], out, depth + 1);
}

/** The schema.org types the page says it is, in its JSON-LD and its microdata, lowercased. */
export function declaredTypes(doc: Document): Set<string> {
  const types = new Set<string>();
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      typesIn(JSON.parse(script.textContent ?? ''), types);
    } catch {
      // Malformed JSON-LD is common; it just says nothing.
    }
  }
  for (const el of doc.querySelectorAll('[itemtype]')) {
    for (const url of el.getAttribute('itemtype')!.split(/\s+/)) types.add(url.split('/').pop()!.toLowerCase());
  }
  return types;
}

const declares = (types: Set<string>, wanted: string[]) => wanted.some((t) => types.has(t.toLowerCase()));

function ogType(doc: Document): string {
  return doc.querySelector('meta[property="og:type"]')?.getAttribute('content')?.trim().toLowerCase() ?? '';
}

/** Does the page say it's an article, in its JSON-LD, its microdata, or its Open Graph type? */
export function declaresArticle(doc: Document, types = declaredTypes(doc)): boolean {
  return declares(types, ARTICLE_TYPES) || ogType(doc) === 'article';
}

/** Shops say so for search engines; Amazon, the biggest, doesn't, so it's known by its own page. */
function isProduct(doc: Document, types: Set<string>): boolean {
  return declares(types, PRODUCT_TYPES) || ['product', 'og:product', 'product.item'].includes(ogType(doc)) || doc.querySelector('#productTitle') !== null;
}

/** A page about one video: it says so, or its biggest video takes up most of the window's width. */
function isVideo(doc: Document): boolean {
  if (ogType(doc).startsWith('video')) return true;
  const width = doc.defaultView?.innerWidth ?? 0;
  return Array.from(doc.querySelectorAll('video')).some((video) => {
    const rect = video.getBoundingClientRect();
    return rect.height > 0 && width > 0 && rect.width >= width * MAIN_VIDEO_SHARE;
  });
}

const normalized = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

/** A results page shows what was searched for in its search box, and has it in its address. */
function isSearch(doc: Document, types: Set<string>): boolean {
  if (declares(types, ['SearchResultsPage'])) return true;
  const searched = new Set(
    Array.from(new URL(doc.location.href).searchParams.values())
      .map(normalized)
      .filter((v) => v.length > 0),
  );
  if (searched.size === 0) return false;
  const boxes = doc.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[type="search"], input[type="text"], input:not([type]), textarea');
  return Array.from(boxes).some((box) => searched.has(normalized(box.value)) && box.getClientRects().length > 0);
}

/** Forums and Q&A sites say so for search engines; Reddit and Hacker News are known by their threads. */
function isForum(doc: Document, types: Set<string>): boolean {
  return declares(types, FORUM_TYPES) || doc.querySelector('shreddit-comment-tree, .commentarea .sitetable, table.comment-tree') !== null;
}

/**
 * The kinds of page this is, of those asked about. A recipe page has a schema.org recipe; an article
 * page says it's an article and has an article's worth of text (a recipe page isn't counted as one).
 */
export function detectPageKind(doc: Document, wanted: DetectedKind[] = ['article', 'recipe']): PageKinds {
  const types = declaredTypes(doc);
  const kinds: PageKinds = {};
  const recipe = extractRecipe(doc) !== null;
  if (wanted.includes('recipe')) kinds.recipe = recipe;
  if (wanted.includes('article')) {
    kinds.article = false;
    if (!recipe && declaresArticle(doc, types)) {
      try {
        kinds.article = (extractArticle(doc)?.words ?? 0) >= ARTICLE_WORDS;
      } catch {
        // Readability can fail on unusual documents; then it isn't an article as far as rules go.
      }
    }
  }
  if (wanted.includes('product')) kinds.product = isProduct(doc, types);
  if (wanted.includes('video')) kinds.video = isVideo(doc);
  if (wanted.includes('search')) kinds.search = isSearch(doc, types);
  if (wanted.includes('forum')) kinds.forum = isForum(doc, types);
  return kinds;
}

/**
 * Is the site dark on its own? Measured with Dark Reader's styles (and Alter's) switched off for a
 * moment. They're switched back on in the same task, so the page never paints without them.
 */
export function siteIsDark(doc: Document): boolean {
  const sheets = Array.from(doc.querySelectorAll<HTMLStyleElement | HTMLLinkElement>('style.darkreader, link.darkreader'))
    .map((el) => el.sheet)
    .filter((sheet): sheet is CSSStyleSheet => sheet !== null && !sheet.disabled);
  for (const sheet of sheets) sheet.disabled = true;
  try {
    const color = parseColor(visibleBackground(doc));
    return color !== null && luminance(color) < DARK_LUMINANCE;
  } finally {
    for (const sheet of sheets) sheet.disabled = false;
  }
}

export interface RuleLayer {
  id: string;
  content: StyleContent;
  behavior?: RuleBehavior;
}

/**
 * What each rule that's on for this site is doing on this page, by rule id; rules that don't fit the
 * page are left out. 'waiting': the page says it's an article, and the reader view opens once enough
 * of it has loaded to tell.
 */
export type RuleStates = Record<string, 'on' | 'already-dark' | 'waiting'>;

/** A view a rule is about to open, shown as such while the page loads. */
export type WaitingView = 'reader' | 'recipe';

/** Is this node, or the text inside it, something that says what kind of page this is? */
function saysPageKind(node: Node): boolean {
  const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
  if (!el) return false;
  return (
    (el.localName === 'script' && el.getAttribute('type') === 'application/ld+json') ||
    (el.localName === 'meta' && el.getAttribute('property') === 'og:type') ||
    el.hasAttribute('itemtype')
  );
}

/**
 * Works out which of the user's rules apply on this page and hands them to the applier as layers.
 * Rules for every page apply from the start (before first paint, where the page agent is registered).
 * Rules for a kind of page wait until the page has loaded enough to tell, and are worked out again
 * when a single-page app moves to another page. Dark mode steps aside on sites that are dark already.
 */
export class RuleRunner {
  private settings: RuleSettings = [];
  private kinds: PageKinds = {};
  /** The page says it's an article (it may still turn out too short to count as one). */
  private declaredArticle = false;
  private alreadyDark = false;
  private darkChecked = false;
  private detecting = false;
  private emitted = '';
  private url: string;
  private kindTimer: ReturnType<typeof setTimeout> | undefined;
  private navigationTimer: ReturnType<typeof setInterval> | undefined;
  /** Watches the page arrive, to tell what kind it is before it has finished loading. */
  private parsing: MutationObserver | null = null;
  private destroyed = false;

  constructor(
    private readonly doc: Document,
    private readonly hostname: string,
    private readonly onChange: (layers: RuleLayer[], waiting: WaitingView | null) => void,
  ) {
    this.url = doc.location.href;
  }

  set(settings: RuleSettings): void {
    this.settings = settings;
    this.update();
  }

  get state(): RuleStates {
    const states: RuleStates = {};
    for (const rule of this.applying()) {
      states[ruleId(rule)] = rule.action === 'dark-mode' && this.alreadyDark ? 'already-dark' : 'on';
    }
    if (this.waiting() === 'reader') {
      for (const rule of this.onSite()) if (rule.action === 'reader-view') states[ruleId(rule)] = 'waiting';
    }
    return states;
  }

  destroy(): void {
    this.destroyed = true;
    clearTimeout(this.kindTimer);
    clearInterval(this.navigationTimer);
    this.stopWatchingParsing();
  }

  private onSite() {
    return rulesOnSite(this.settings, this.hostname);
  }

  private applying() {
    return applicableRules(this.onSite(), this.kinds);
  }

  /**
   * The view that's about to open: the reader view on a page that says it's an article, until
   * enough of it has loaded to count its words. (A recipe opens as soon as its data arrives.)
   */
  private waiting(): WaitingView | null {
    if (!this.detecting || !this.declaredArticle || this.kinds.article) return null;
    return this.onSite().some((r) => r.action === 'reader-view') ? 'reader' : null;
  }

  private update(): void {
    if (this.destroyed) return;
    const onSite = this.onSite();
    const needed = kindsNeeded(onSite);
    // A rule for a kind of page not looked for yet (just added, say): look again.
    if (needed.some((k) => !(k in this.kinds)) && !this.detecting) this.detectKind();
    if (needed.length) this.watchNavigation();
    if (onSite.some((r) => r.action === 'dark-mode') && !this.darkChecked) this.checkDark();
    this.emit();
  }

  private emit(): void {
    const layers: RuleLayer[] = this.applying()
      .filter((rule) => !(rule.action === 'dark-mode' && this.alreadyDark))
      .map((rule) => {
        const { content, behavior } = action(rule.action);
        return {
          id: ruleLayerId(rule),
          content: content.focus.mode === 'off' ? content : { ...content, focus: { ...content.focus, exact: true } },
          ...(behavior && { behavior }),
        };
      });
    const waiting = this.waiting();
    const key = `${layers.map((l) => l.id).join()}|${waiting}`;
    if (key === this.emitted) return;
    this.emitted = key;
    this.onChange(layers, waiting);
  }

  private detectKind(attempt = 0): void {
    if (this.destroyed) return;
    this.detecting = true;
    if (this.doc.readyState === 'loading') {
      this.watchParsing();
      const url = this.url;
      this.doc.addEventListener(
        'DOMContentLoaded',
        () => {
          this.stopWatchingParsing();
          if (url === this.url && this.detecting) this.detectKind(attempt);
        },
        { once: true },
      );
      return;
    }
    const needed = kindsNeeded(this.onSite());
    this.kinds = { ...this.kinds, ...detectPageKind(this.doc, needed) };
    this.declaredArticle = !this.kinds.recipe && declaresArticle(this.doc);
    const again = needed.some((k) => !this.kinds[k]) && attempt < RETRY_DELAYS_MS.length;
    if (again) this.kindTimer = setTimeout(() => this.detectKind(attempt + 1), RETRY_DELAYS_MS[attempt]);
    else this.detecting = false;
    this.emit();
  }

  /**
   * Most recipe sites put their recipe data in the page's <head>, long before the rest has loaded
   * (ads and scripts can hold that up for seconds). Read it as it arrives, so the recipe view opens
   * before the page shows. An article needs its text, so it can only be told by the end; meanwhile
   * the page saying it's one is enough to show that the reader view is on its way.
   */
  private watchParsing(): void {
    if (this.parsing) return;
    this.parsing = new MutationObserver((records) => {
      if (records.some((r) => saysPageKind(r.target) || Array.from(r.addedNodes).some(saysPageKind))) this.lookWhileLoading();
    });
    this.parsing.observe(this.doc, { childList: true, subtree: true, characterData: true });
    this.lookWhileLoading();
  }

  private stopWatchingParsing(): void {
    this.parsing?.disconnect();
    this.parsing = null;
  }

  private lookWhileLoading(): void {
    if (this.destroyed || !this.detecting) return;
    // A script's text can arrive in pieces; until it's whole it doesn't parse, and says nothing yet.
    if (extractRecipe(this.doc)) {
      // The rest of the page's kinds are worked out once it has loaded.
      this.kinds = { ...this.kinds, recipe: true };
      this.declaredArticle = false;
      this.stopWatchingParsing();
    } else {
      this.declaredArticle = declaresArticle(this.doc);
    }
    this.emit();
  }

  private checkDark(): void {
    this.darkChecked = true;
    // A moment after load, so the site's own styles and scripts have settled. Not a frame:
    // frames don't run in background tabs.
    const check = () =>
      setTimeout(() => {
        if (this.destroyed) return;
        this.alreadyDark = siteIsDark(this.doc);
        this.emit();
      }, 100);
    if (this.doc.readyState === 'complete') check();
    else this.doc.defaultView!.addEventListener('load', check, { once: true });
  }

  /** Single-page apps change pages without reloading: forget the old page's kind and look at the new one. */
  private watchNavigation(): void {
    if (this.navigationTimer) return;
    this.navigationTimer = setInterval(() => {
      if (this.doc.location.href === this.url) return;
      this.url = this.doc.location.href;
      clearTimeout(this.kindTimer);
      this.kinds = {};
      this.declaredArticle = false;
      this.detecting = false;
      this.emit();
      if (kindsNeeded(this.onSite()).length) this.detectKind();
    }, NAVIGATION_POLL_MS);
  }
}

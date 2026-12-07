import { DARK_MODE_OFF, FOCUS_OFF, type StyleContent } from './patches';

/**
 * Rules: the user's own "on this kind of page, do this", applied on their own on every site,
 * instead of one site at a time. A rule pairs a kind of page Alter can recognize with a built-in
 * action, so it needs no model and no key. A change saved on a site is layered after the rules, so
 * it wins, and each rule can be turned off on any one site.
 */

/** Kinds of page Alter can recognize, mostly from the data pages declare for search engines. */
export type PageKindId = 'every-page' | 'article' | 'recipe' | 'product' | 'video' | 'search' | 'forum';

export interface PageKindInfo {
  id: PageKindId;
  /** As it reads after "On": "On recipe pages". */
  label: string;
  /** As it reads at the end of a rule's title: "Dark mode on recipe pages". */
  phrase: string;
}

export const PAGE_KINDS: PageKindInfo[] = [
  { id: 'every-page', label: 'Every page', phrase: 'everywhere' },
  { id: 'article', label: 'Articles', phrase: 'on articles' },
  { id: 'recipe', label: 'Recipe pages', phrase: 'on recipe pages' },
  { id: 'product', label: 'Product pages', phrase: 'on product pages' },
  { id: 'video', label: 'Video pages', phrase: 'on video pages' },
  { id: 'search', label: 'Search results', phrase: 'on search results' },
  { id: 'forum', label: 'Forums and threads', phrase: 'on forums' },
];

/** The kinds of page that are told apart by looking at the page (every page needs no looking). */
export type DetectedKind = Exclude<PageKindId, 'every-page'>;

/** What kind of page this is. A kind left out isn't known yet (or wasn't looked for). */
export type PageKinds = Partial<Record<DetectedKind, boolean>>;

export type ActionId =
  | 'dark-mode'
  | 'reader-view'
  | 'recipe-view'
  | 'larger-text'
  | 'reduce-motion'
  | 'stop-autoplay'
  | 'hide-comments'
  | 'hide-popups';

/** Something the page agent does beyond styles. */
export type RuleBehavior = 'stop-autoplay';

export interface ActionInfo {
  id: ActionId;
  label: string;
  description: string;
  /** The only kinds of page it makes sense on; any kind when left out. */
  kinds?: PageKindId[];
  content: StyleContent;
  behavior?: RuleBehavior;
}

/** Below this, a page declared as an article is mostly not one (a stub, a gallery, a paywall). */
export const ARTICLE_WORDS = 250;

/** Turns off animation, transitions, and smooth scrolling while letting each animation land on its end state. */
const REDUCE_MOTION_CSS = `*, *::before, *::after {
  animation-delay: 0s !important;
  animation-duration: 1ms !important;
  animation-iteration-count: 1 !important;
  transition-delay: 0s !important;
  transition-duration: 1ms !important;
  scroll-behavior: auto !important;
}
`;

/**
 * Everything on the page a size larger, like zooming in. On <body>, not <html>, so Alter's own
 * panel and reading views (which sit on <html>) keep their size; the page still fits the window.
 */
const LARGER_TEXT_CSS = `body {
  zoom: 1.15 !important;
}
`;

/**
 * Comment sections, by the names the common comment systems and site builders give them
 * (WordPress, Disqus, OpenWeb, Coral, Facebook, wpDiscuz, giscus, utterances, YouTube).
 * Never by "comment" anywhere in a class name, which would also catch "commentary".
 */
const HIDE_COMMENTS_CSS = `#comments,
#comment-section,
#comments-section,
.comments-area,
.comments-section,
.comment-section,
.wp-block-comments,
#respond,
.comment-respond,
#disqus_thread,
#wpdcom,
.fb-comments,
[data-spotim-module="conversation"],
#coral_thread,
#coral_talk_stream,
.giscus,
.utterances,
ytd-comments,
section[aria-label="Comments" i] {
  display: none !important;
}
`;

/**
 * Cookie banners and newsletter pop-ups, by the names the widely used consent and sign-up tools give
 * them. Hidden, not answered: the site carries on as if nothing was accepted. Some of these tools
 * also stop the page from scrolling while they're open; that's undone too.
 */
const HIDE_POPUPS_CSS = `#onetrust-consent-sdk,
#CybotCookiebotDialog,
#CybotCookiebotDialogBodyUnderlay,
#usercentrics-root,
#usercentrics-cmp-ui,
.qc-cmp2-container,
.fc-consent-root,
#didomi-host,
.cc-window,
.cky-consent-container,
.cky-overlay,
#cookie-law-info-bar,
#truste-consent-track,
.osano-cm-window,
[id^="sp_message_container_"],
#cmpbox,
#cmpbox2,
.cmplz-cookiebanner,
#BorlabsCookieBox,
#moove_gdpr_cookie_info_bar,
#iubenda-cs-banner,
#hs-eu-cookie-confirmation,
#cookiescript_injected,
#axeptio_overlay,
#tarteaucitronRoot,
.mc-modal,
.mc-modal-bg,
.mc-banner,
.leadinModal,
.wisepops-root,
div[aria-label="POPUP Form"],
[id^="om-"][id$="-holder"],
#attentive_overlay {
  display: none !important;
}
html.sp-message-open,
html.sp-message-open body,
body.didomi-popup-open,
body.qc-cmp-ui-showing {
  overflow: auto !important;
}
`;

const styles = (css: string): StyleContent => ({ css, darkMode: DARK_MODE_OFF, focus: FOCUS_OFF });

export const ACTIONS: ActionInfo[] = [
  {
    id: 'dark-mode',
    label: 'Dark mode',
    description: 'Skipped where the site is dark already',
    content: { css: '', darkMode: { enabled: true, brightness: 100, contrast: 100, sepia: 0 }, focus: FOCUS_OFF },
  },
  {
    id: 'reader-view',
    label: 'Reader view',
    description: 'Just the story, in clean type',
    kinds: ['article'],
    content: { css: '', darkMode: DARK_MODE_OFF, focus: { mode: 'reader', theme: 'auto', textSize: 'normal' } },
  },
  {
    id: 'recipe-view',
    label: 'Recipe view',
    description: 'Just the ingredients and the steps',
    kinds: ['recipe'],
    content: { css: '', darkMode: DARK_MODE_OFF, focus: { mode: 'recipe', theme: 'auto', textSize: 'normal' } },
  },
  { id: 'larger-text', label: 'Larger text', description: 'Everything a size up, like zooming in', content: styles(LARGER_TEXT_CSS) },
  { id: 'reduce-motion', label: 'Reduce motion', description: 'No animations or smooth scrolling', content: styles(REDUCE_MOTION_CSS) },
  {
    id: 'stop-autoplay',
    label: 'Stop autoplay',
    description: 'Videos wait until you press play',
    content: styles(''),
    behavior: 'stop-autoplay',
  },
  {
    id: 'hide-comments',
    label: 'Hide comments',
    description: 'Comment sections, on most sites',
    // On a forum, the comments are the page.
    kinds: ['every-page', 'article', 'recipe', 'product', 'video'],
    content: styles(HIDE_COMMENTS_CSS),
  },
  {
    id: 'hide-popups',
    label: 'Hide pop-ups',
    description: 'Cookie banners and newsletter sign-ups',
    content: styles(HIDE_POPUPS_CSS),
  },
];

export function pageKind(id: PageKindId): PageKindInfo {
  return PAGE_KINDS.find((k) => k.id === id)!;
}

export function action(id: ActionId): ActionInfo {
  return ACTIONS.find((a) => a.id === id)!;
}

/** The actions that make sense on a kind of page. */
export function actionsFor(kind: PageKindId): ActionInfo[] {
  return ACTIONS.filter((a) => !a.kinds || a.kinds.includes(kind));
}

/** One of the user's rules. A kind of page and an action make a rule; there's at most one of each pair. */
export interface Rule {
  kind: PageKindId;
  action: ActionId;
  enabled: boolean;
  /** Sites (hostnames) the rule is turned off on. */
  except: string[];
}

export type RuleSettings = Rule[];

/** A rule's id, for the page, the panel, and the stored list: its kind of page and its action. */
export function ruleId(rule: Pick<Rule, 'kind' | 'action'>): string {
  return `${rule.kind}:${rule.action}`;
}

export function ruleTitle(rule: Pick<Rule, 'kind' | 'action'>): string {
  return `${action(rule.action).label} ${pageKind(rule.kind).phrase}`;
}

/** The rules a new install starts with, off: the ones most people want, and examples of what a rule is. */
export const STARTER_RULES: RuleSettings = [
  { kind: 'every-page', action: 'dark-mode', enabled: false, except: [] },
  { kind: 'recipe', action: 'recipe-view', enabled: false, except: [] },
  { kind: 'article', action: 'reader-view', enabled: false, except: [] },
  { kind: 'every-page', action: 'hide-popups', enabled: false, except: [] },
];

/** Rules apply on any site, so they need access to every site. */
export const ALL_SITES = '*://*/*';

/** Stored settings as Alter can use them: rules it can apply, each pair once, with well-formed values. */
export function cleanRuleSettings(stored: unknown): RuleSettings {
  if (!Array.isArray(stored)) return STARTER_RULES;
  const out: RuleSettings = [];
  for (const value of stored as Partial<Rule>[]) {
    if (!value || typeof value !== 'object') continue;
    const kind = PAGE_KINDS.find((k) => k.id === value.kind)?.id;
    const act = ACTIONS.find((a) => a.id === value.action);
    if (!kind || !act || (act.kinds && !act.kinds.includes(kind))) continue;
    if (out.some((r) => r.kind === kind && r.action === act.id)) continue;
    const except = Array.isArray(value.except) ? [...new Set(value.except.filter((h): h is string => typeof h === 'string' && h !== ''))] : [];
    out.push({ kind, action: act.id, enabled: value.enabled === true, except });
  }
  return out;
}

export function anyRuleOn(rules: RuleSettings): boolean {
  return rules.some((r) => r.enabled);
}

/** Rules that are on and not turned off on this site, whatever the page. */
export function rulesOnSite(rules: RuleSettings, hostname: string): Rule[] {
  return rules.filter((r) => r.enabled && !r.except.includes(hostname));
}

/** Rules that are on but turned off on this site. */
export function rulesExceptedOn(rules: RuleSettings, hostname: string): Rule[] {
  return rules.filter((r) => r.enabled && r.except.includes(hostname));
}

/** The kinds of page the rules on a site need told apart. */
export function kindsNeeded(onSite: Rule[]): DetectedKind[] {
  return [...new Set(onSite.map((r) => r.kind).filter((k): k is DetectedKind => k !== 'every-page'))];
}

/**
 * The rules that apply on this page. Rules for a kind of page wait until it's known. Only one reading
 * view can show: a recipe page gets the recipe view rather than the reader view, since recipe pages
 * are usually articles too.
 */
export function applicableRules(onSite: Rule[], kinds: PageKinds): Rule[] {
  const applies = onSite.filter((r) => r.kind === 'every-page' || kinds[r.kind] === true);
  const recipeView = applies.some((r) => r.action === 'recipe-view');
  return applies.filter((r) => !(recipeView && r.action === 'reader-view'));
}

/** The rule as a layer for the page: its own id space, so it never collides with a saved change. */
export function ruleLayerId(rule: Pick<Rule, 'kind' | 'action'>): string {
  return `rule:${ruleId(rule)}`;
}

const matches = (id: string) => (r: Rule) => ruleId(r) === id;

/** Add a rule, on, at the end; one that's there already is turned on instead. */
export function withRuleAdded(rules: RuleSettings, kind: PageKindId, act: ActionId): RuleSettings {
  const id = ruleId({ kind, action: act });
  if (rules.some(matches(id))) return withRuleEnabled(rules, id, true);
  return [...rules, { kind, action: act, enabled: true, except: [] }];
}

export function withRuleRemoved(rules: RuleSettings, id: string): RuleSettings {
  return rules.filter((r) => !matches(id)(r));
}

/** Turn a rule on or off everywhere, keeping the sites it's turned off on. */
export function withRuleEnabled(rules: RuleSettings, id: string, enabled: boolean): RuleSettings {
  return rules.map((r) => (matches(id)(r) ? { ...r, enabled } : r));
}

/** Turn a rule off (or back on) on one site. */
export function withRuleOnSite(rules: RuleSettings, id: string, hostname: string, on: boolean): RuleSettings {
  return rules.map((r) => {
    if (!matches(id)(r)) return r;
    const except = r.except.filter((h) => h !== hostname);
    return { ...r, except: on ? except : [...except, hostname].sort() };
  });
}

import type { PageSummary } from './messages';
import { DARK_MODE_OFF, FOCUS_OFF, hostnameFromKey, modifyPatches, normalizePatch, type Patch, type PatchContent } from './patches';

/**
 * Ready-made changes: written and tested once, saved in one click, with no request to the model
 * and no API key. A preset saves as an ordinary change, so turning it off, deleting it and the
 * health report all work as for any other. It remembers which preset and version it came from,
 * so a new release can bring it up to date.
 */
export interface Preset {
  id: string;
  /** Bumped whenever the content changes, so saved copies are updated on the next release. */
  version: number;
  title: string;
  /** One short line on what it does, shown under the title. */
  description: string;
  /** What a user would have asked for; kept as the saved change's request, so it can be redone. */
  request: string;
  content: Pick<PatchContent, 'css'> & Partial<PatchContent>;
}

export interface SitePresets {
  /** The site's name as people know it. */
  site: string;
  hosts: RegExp;
  presets: Preset[];
}

const hide = (...selectors: string[]) => `${selectors.join(',\n')} {\n  display: none !important;\n}\n`;

/**
 * Selectors were checked on the live sites in December 2026. YouTube's tag names are stable; Google's
 * class names are not, so its presets lean on ids and data attributes, and each guards with :has() so
 * nothing else is hidden if the page changes shape.
 */
export const SITE_PRESETS: SitePresets[] = [
  {
    site: 'YouTube',
    hosts: /^(www\.)?youtube\.com$/,
    presets: [
      {
        id: 'youtube-shorts',
        version: 1,
        title: 'Hide Shorts',
        description: 'Shelves, results, sidebar, and channel tabs',
        request: 'Hide Shorts everywhere on YouTube',
        content: {
          css: hide(
            'ytd-guide-entry-renderer:has(a[title="Shorts"])',
            'ytd-mini-guide-entry-renderer:has(a[href="/shorts/"])',
            'grid-shelf-view-model:has(ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2)',
            'ytd-reel-shelf-renderer',
            'ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts])',
            'ytd-video-renderer:has(a[href^="/shorts/"])',
            'ytd-rich-item-renderer:has(a[href^="/shorts/"])',
            'yt-tab-shape[tab-title="Shorts"]',
          ),
        },
      },
      {
        id: 'youtube-home-feed',
        version: 1,
        title: 'Hide the home feed',
        description: 'Open YouTube to search, not recommendations',
        request: 'Hide the recommended videos on the YouTube home page',
        content: { css: hide('ytd-browse[page-subtype="home"] ytd-rich-grid-renderer') },
      },
      {
        id: 'youtube-related',
        version: 1,
        title: 'Hide recommended videos',
        description: 'The list beside the video you’re watching',
        request: 'Hide the recommended videos next to the video I am watching',
        content: { css: hide('ytd-watch-flexy #related') },
      },
      {
        id: 'youtube-end-screens',
        version: 1,
        title: 'Hide end screens',
        description: 'Cards and video walls as a video ends',
        request: 'Hide the suggested videos that cover the end of a video and the grid shown after it',
        content: { css: hide('.ytp-ce-element', '.html5-endscreen', '.ytp-endscreen-content', '.ytp-fullscreen-grid') },
      },
      {
        id: 'youtube-comments',
        version: 1,
        title: 'Hide comments',
        description: 'Under every video',
        request: 'Hide the comments under YouTube videos',
        content: { css: hide('ytd-watch-flexy ytd-comments#comments') },
      },
    ],
  },
  {
    site: 'Google',
    // Google search on its country domains too: google.com, google.co.uk, google.com.au, google.nl…
    hosts: /^www\.google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/,
    presets: [
      {
        id: 'google-ai-overviews',
        version: 1,
        title: 'Hide AI Overviews',
        description: 'The AI answer above results, and AI Mode',
        request: 'Hide AI Overviews and the AI Mode tab on Google search',
        content: {
          css: hide(
            '#Odp5De:has([data-aioc], #m-x-content)',
            '[jsname="Ya7sxe"]:has([data-aioc], #m-x-content)',
            '[role="listitem"]:has(> div > div > a[href*="udm=50"])',
          ),
        },
      },
      {
        id: 'google-people-also-ask',
        version: 1,
        title: 'Hide “People also ask”',
        description: 'The related questions between results',
        request: 'Hide the "People also ask" box on Google search',
        content: { css: hide('.A6K0A:has(> div > [data-initq])', '[data-initq]') },
      },
    ],
  },
  {
    site: 'X',
    // X translates its labels, so these lean on data-testid, links, and the shape of the page instead.
    hosts: /^(www\.)?(x|twitter)\.com$/,
    presets: [
      {
        id: 'x-ads',
        version: 1,
        title: 'Hide ads',
        description: 'Promoted posts in your timeline',
        request: 'Hide the ads in my X timeline',
        // An ad's post sits right inside X's placement tracker; an ordinary post's doesn't.
        content: { css: hide('[data-testid="cellInnerDiv"]:has(> div > div > [data-testid="placementTracking"] > article)') },
      },
      {
        id: 'x-trends',
        version: 1,
        title: 'Hide trends and news',
        description: 'What’s happening, Today’s News, and scores',
        request: 'Hide the trends, news, and scores in the X sidebar',
        content: {
          css: hide(
            '[data-testid="sidebarColumn"] div:has(> section [data-testid="trend"])',
            '[data-testid="sidebarColumn"] div:has(> [data-testid$="_sidebar"])',
          ),
        },
      },
      {
        id: 'x-who-to-follow',
        version: 1,
        title: 'Hide “Who to follow”',
        description: 'Suggested accounts in the sidebar',
        request: 'Hide the "Who to follow" suggestions in the X sidebar',
        content: { css: hide('[data-testid="sidebarColumn"] div:has(> div > aside a[href^="/i/connect_people"])') },
      },
      {
        id: 'x-grok',
        version: 1,
        title: 'Hide Grok',
        description: 'In the menu and on every post',
        request: 'Hide Grok on X',
        content: {
          css: hide(
            'nav a[href="/i/grok"]',
            // The button on each post, found by its icon since its label is translated.
            'article div:has(> button path[d^="M12.745 20.54"])',
          ),
        },
      },
      {
        id: 'x-premium',
        version: 1,
        title: 'Hide Premium upsells',
        description: 'In the menu and the sidebar',
        request: 'Hide the prompts to subscribe to X Premium',
        content: {
          css: hide(
            'nav a[href^="/i/premium"]',
            'nav a[href^="/i/verified-orgs"]',
            '[data-testid="sidebarColumn"] div:has(> div > aside a[href^="/i/premium"])',
          ),
        },
      },
    ],
  },
];

/** Built into Alter and fine on any site; offered without a key, since Claude reaches them with one. */
export const BUILT_IN_PRESETS = {
  darkMode: {
    id: 'dark-mode',
    version: 1,
    title: 'Dark mode',
    description: 'Dark colors, with photos left as they are',
    request: 'Create a dark mode',
    content: { css: '', darkMode: { enabled: true, brightness: 100, contrast: 100, sepia: 0 } },
  },
  reader: {
    id: 'reader-view',
    version: 1,
    title: 'Reader view',
    description: 'Just the article, in clean, comfortable type',
    request: 'Show just the article',
    content: { css: '', focus: { mode: 'reader', theme: 'auto', textSize: 'normal' } },
  },
  recipe: {
    id: 'recipe-view',
    version: 1,
    title: 'Recipe view',
    description: 'Just the ingredients and the steps',
    request: 'Show just the recipe',
    content: { css: '', focus: { mode: 'recipe', theme: 'auto', textSize: 'normal' } },
  },
} satisfies Record<string, Preset>;

/** Below this, the reader view isn't worth offering: the page is mostly not an article. */
const ARTICLE_WORDS = 250;

const ALL_PRESETS: Preset[] = [...SITE_PRESETS.flatMap((s) => s.presets), ...Object.values(BUILT_IN_PRESETS)];

export function presetById(id: string): Preset | undefined {
  return ALL_PRESETS.find((p) => p.id === id);
}

/** The site's presets, or null where there are none. */
export function sitePresetsFor(hostname: string): SitePresets | null {
  return SITE_PRESETS.find((s) => s.hosts.test(hostname)) ?? null;
}

/** The built-in views that make sense on this page: dark mode unless it's dark already, and a reading view where there's something to read. */
export function builtInPresetsFor(summary: Pick<PageSummary, 'colors' | 'focusAvailability'>): Preset[] {
  const picks: Preset[] = [];
  if (summary.colors.visibleBackgroundLuminance >= 0.2) picks.push(BUILT_IN_PRESETS.darkMode);
  const { recipe, article } = summary.focusAvailability;
  if (recipe) picks.push(BUILT_IN_PRESETS.recipe);
  else if (article && article.words >= ARTICLE_WORDS) picks.push(BUILT_IN_PRESETS.reader);
  return picks;
}

/** Leave out presets already saved on the site. */
export function notYetAdded(presets: Preset[], saved: Patch[]): Preset[] {
  const added = new Set(saved.flatMap((p) => (p.preset ? [p.preset.id] : [])));
  return presets.filter((p) => !added.has(p.id));
}

function contentOf(preset: Preset): PatchContent {
  return { darkMode: DARK_MODE_OFF, focus: FOCUS_OFF, js: '', ...preset.content };
}

/** A preset as a saved change on the site. */
export function presetPatch(preset: Preset, hostname: string, id: string, now: number): Patch {
  return {
    ...contentOf(preset),
    id,
    hostname,
    title: preset.title,
    summary: preset.description,
    intent: preset.request,
    enabled: true,
    model: 'preset',
    createdAt: now,
    preset: { id: preset.id, version: preset.version },
  };
}

/**
 * Bring saved presets up to the versions in this release, keeping whether each is on.
 * Returns the same array when nothing changed.
 */
export function refreshPresets(patches: Patch[]): Patch[] {
  let changed = false;
  const next = patches.map((patch) => {
    const preset = patch.preset && presetById(patch.preset.id);
    if (!preset || preset.version === patch.preset!.version) return patch;
    changed = true;
    return {
      ...patch,
      ...contentOf(preset),
      title: preset.title,
      summary: preset.description,
      intent: preset.request,
      preset: { id: preset.id, version: preset.version },
    };
  });
  return changed ? next : patches;
}

/** After an update, bring every site's saved presets up to this release's versions. */
export async function refreshSavedPresets(): Promise<void> {
  const all = await chrome.storage.local.get(null);
  for (const [key, value] of Object.entries(all)) {
    const hostname = hostnameFromKey(key);
    if (hostname === null || !Array.isArray(value)) continue;
    const saved = (value as Patch[]).map(normalizePatch);
    if (refreshPresets(saved) === saved) continue;
    await modifyPatches(hostname, refreshPresets);
  }
}

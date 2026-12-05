import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkCss } from '../../src/lib/css-safety';
import { DARK_MODE_OFF, FOCUS_OFF, storageKey, type Patch } from '../../src/lib/patches';
import {
  BUILT_IN_PRESETS,
  builtInPresetsFor,
  notYetAdded,
  presetById,
  presetPatch,
  refreshPresets,
  refreshSavedPresets,
  SITE_PRESETS,
  sitePresetsFor,
  type Preset,
} from '../../src/lib/presets';

const ALL: Preset[] = [...SITE_PRESETS.flatMap((s) => s.presets), ...Object.values(BUILT_IN_PRESETS)];

const page = (changes: { luminance?: number; article?: number; recipe?: boolean } = {}) => ({
  colors: { rootBackground: '', bodyBackground: '', bodyText: '', visibleBackground: '', visibleBackgroundLuminance: changes.luminance ?? 1 },
  focusAvailability: {
    article: changes.article === undefined ? null : { title: 'Story', words: changes.article },
    recipe: changes.recipe ? { name: 'Soup' } : null,
  },
});

const own = (changes: Partial<Patch> = {}): Patch => ({
  id: 'own',
  hostname: 'www.youtube.com',
  title: 'Bigger titles',
  summary: '',
  intent: 'make titles bigger',
  css: 'h1 { font-size: 2em }',
  darkMode: DARK_MODE_OFF,
  focus: FOCUS_OFF,
  js: '',
  enabled: true,
  model: 'claude-haiku-5-5',
  createdAt: 1,
  ...changes,
});

describe('the preset catalog', () => {
  it('gives every preset its own id', () => {
    const ids = ALL.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(ALL.map((p) => [p.id, p] as const))('%s passes the CSS checks Claude’s changes must pass, and parses', (_, preset) => {
    expect(checkCss(preset.content.css).problems).toEqual([]);
    const style = document.createElement('style');
    style.textContent = preset.content.css;
    document.head.append(style);
    const rules = style.sheet!.cssRules.length;
    style.remove();
    if (preset.content.css.trim()) expect(rules).toBeGreaterThan(0);
  });

  it('describes every preset in a line that fits the panel, without a trailing period', () => {
    for (const preset of ALL) {
      expect(preset.description.length).toBeLessThanOrEqual(46);
      expect(preset.description).not.toMatch(/\.$/);
      expect(preset.version).toBeGreaterThan(0);
    }
  });
});

describe('sitePresetsFor', () => {
  it.each([
    ['www.youtube.com', 'YouTube'],
    ['youtube.com', 'YouTube'],
    ['www.google.com', 'Google'],
    ['www.google.co.uk', 'Google'],
    ['www.google.com.au', 'Google'],
    ['www.google.nl', 'Google'],
    ['x.com', 'X'],
    ['twitter.com', 'X'],
  ])('offers presets on %s', (hostname, site) => {
    expect(sitePresetsFor(hostname)?.site).toBe(site);
  });

  it.each(['m.youtube.com', 'youtube.com.evil.test', 'mail.google.com', 'www.google.evil.com', 'docs.google.com', 'pro.x.com', 'xx.com', 'x.com.evil.test', 'alter.test'])(
    'offers none on %s',
    (hostname) => {
      expect(sitePresetsFor(hostname)).toBeNull();
    },
  );
});

describe('builtInPresetsFor', () => {
  it('offers dark mode on light pages only', () => {
    expect(builtInPresetsFor(page())).toEqual([BUILT_IN_PRESETS.darkMode]);
    expect(builtInPresetsFor(page({ luminance: 0.05 }))).toEqual([]);
  });

  it('offers the reader view for real articles, and the recipe view first on recipe pages', () => {
    expect(builtInPresetsFor(page({ article: 900 }))).toEqual([BUILT_IN_PRESETS.darkMode, BUILT_IN_PRESETS.reader]);
    expect(builtInPresetsFor(page({ article: 40 }))).toEqual([BUILT_IN_PRESETS.darkMode]);
    expect(builtInPresetsFor(page({ article: 900, recipe: true }))).toEqual([BUILT_IN_PRESETS.darkMode, BUILT_IN_PRESETS.recipe]);
  });
});

describe('presetPatch', () => {
  it('saves a preset as an ordinary change that remembers where it came from', () => {
    const preset = presetById('youtube-shorts')!;
    expect(presetPatch(preset, 'www.youtube.com', 'id-1', 5)).toEqual({
      id: 'id-1',
      hostname: 'www.youtube.com',
      title: 'Hide Shorts',
      summary: preset.description,
      intent: preset.request,
      css: preset.content.css,
      darkMode: DARK_MODE_OFF,
      focus: FOCUS_OFF,
      js: '',
      enabled: true,
      model: 'preset',
      createdAt: 5,
      preset: { id: 'youtube-shorts', version: preset.version },
    });
  });

  it('carries the built-in views’ settings', () => {
    expect(presetPatch(BUILT_IN_PRESETS.darkMode, 'alter.test', 'd', 1).darkMode.enabled).toBe(true);
    expect(presetPatch(BUILT_IN_PRESETS.reader, 'alter.test', 'r', 1).focus.mode).toBe('reader');
  });
});

describe('notYetAdded', () => {
  it('leaves out presets already saved on the site', () => {
    const presets = sitePresetsFor('www.youtube.com')!.presets;
    const saved = [own(), presetPatch(presets[0]!, 'www.youtube.com', 'a', 1)];
    expect(notYetAdded(presets, saved)).toEqual(presets.slice(1));
  });
});

describe('refreshPresets', () => {
  const shorts = presetById('youtube-shorts')!;

  it('brings an older saved version up to date, keeping its id, date, and whether it is on', () => {
    const old = { ...presetPatch(shorts, 'www.youtube.com', 'a', 1), css: '.old { display: none }', title: 'Old', enabled: false, preset: { id: shorts.id, version: 0 } };
    const [updated] = refreshPresets([old]);
    expect(updated).toEqual({ ...presetPatch(shorts, 'www.youtube.com', 'a', 1), enabled: false });
  });

  it('returns the same list when everything is current, so nothing is written', () => {
    const list = [own(), presetPatch(shorts, 'www.youtube.com', 'a', 1)];
    expect(refreshPresets(list)).toBe(list);
  });

  it('leaves alone presets this release no longer has', () => {
    const gone = { ...own(), preset: { id: 'retired', version: 1 } };
    const list = [gone];
    expect(refreshPresets(list)).toBe(list);
  });
});

describe('refreshSavedPresets', () => {
  let store: Record<string, unknown>;
  const set = vi.fn(async (items: Record<string, unknown>) => void Object.assign(store, structuredClone(items)));

  beforeEach(() => {
    set.mockClear();
    store = {};
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: async (key: string | null) => structuredClone(key === null ? store : key in store ? { [key]: store[key] } : {}),
          set,
          remove: async (key: string) => void delete store[key],
        },
      },
    });
  });

  it('updates outdated presets on every site and writes nothing for sites that are current', async () => {
    const shorts = presetById('youtube-shorts')!;
    const overviews = presetById('google-ai-overviews')!;
    store[storageKey('www.youtube.com')] = [own(), { ...presetPatch(shorts, 'www.youtube.com', 'a', 1), css: '', preset: { id: shorts.id, version: 0 } }];
    store[storageKey('www.google.com')] = [presetPatch(overviews, 'www.google.com', 'b', 1)];
    store.settings = { look: 'plain' };

    await refreshSavedPresets();

    expect(set).toHaveBeenCalledTimes(1);
    expect((store[storageKey('www.youtube.com')] as Patch[])[1]!.css).toBe(shorts.content.css);
    expect((store[storageKey('www.youtube.com')] as Patch[])[0]).toEqual(own());
  });
});

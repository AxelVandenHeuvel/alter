import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STARTER_RULES, withRuleAdded, withRuleEnabled, withRuleOnSite, withRuleRemoved } from '../../src/lib/rules';
import {
  cleanDefaults,
  modelName,
  DEFAULT_SETTINGS,
  getSettings,
  MAX_DEFAULTS,
  SETTINGS_KEY,
  STARTER_DEFAULTS,
  updateRules,
  updateSettings,
} from '../../src/lib/settings';

let store: Record<string, unknown>;

beforeEach(() => {
  store = {};
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (key: string) => (key in store ? { [key]: structuredClone(store[key]) } : {}),
        set: async (items: Record<string, unknown>) => void Object.assign(store, structuredClone(items)),
      },
    },
  });
});

describe('settings', () => {
  it('start from the defaults, with the Plain look', async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.look).toBe('plain');
  });

  it('keep the look the user picks', async () => {
    await updateSettings({ look: 'patchwork' });
    expect((await getSettings()).look).toBe('patchwork');
  });

  it('fall back to Plain for a look Alter no longer has', async () => {
    store[SETTINGS_KEY] = { ...DEFAULT_SETTINGS, look: 'velvet' };
    expect((await getSettings()).look).toBe('plain');
  });

  it('start with Haiku, and move anyone who picked Opus to it, since Alter no longer offers Opus', async () => {
    expect((await getSettings()).model).toBe('claude-haiku-5-5');
    store[SETTINGS_KEY] = { ...DEFAULT_SETTINGS, model: 'claude-opus-5-5' };
    expect((await getSettings()).model).toBe('claude-haiku-5-5');
  });

  it('keep Sonnet for anyone who picked it', async () => {
    await updateSettings({ model: 'claude-sonnet-5-5' });
    expect((await getSettings()).model).toBe('claude-sonnet-5-5');
  });

  it('drop settings an older version stored', async () => {
    store[SETTINGS_KEY] = { ...DEFAULT_SETTINGS, provider: 'local' };
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('start with the suggested defaults, including when an older version saved settings without any', async () => {
    expect((await getSettings()).defaults).toEqual(STARTER_DEFAULTS);
    store[SETTINGS_KEY] = { model: 'claude-haiku-5-5' };
    expect((await getSettings()).defaults).toEqual(STARTER_DEFAULTS);
  });

  it('keep an emptied list of defaults empty', async () => {
    await updateSettings({ defaults: [] });
    expect((await getSettings()).defaults).toEqual([]);
  });

  it('keep the defaults the user writes, cleaned up', async () => {
    await updateSettings({ defaults: ['  Use a  serif font ', '', 'use a serif font', 'Hide comments'] });
    expect((await getSettings()).defaults).toEqual(['Use a serif font', 'Hide comments']);
  });

  it('fall back to the suggested defaults when the stored ones are not a list of text', async () => {
    store[SETTINGS_KEY] = { ...DEFAULT_SETTINGS, defaults: 'Dark mode' };
    expect((await getSettings()).defaults).toEqual(STARTER_DEFAULTS);
  });
});

describe('rules in settings', () => {
  it('start with the suggested rules, off', async () => {
    const { rules } = await getSettings();
    expect(rules).toEqual(STARTER_RULES);
    expect(rules.every((r) => !r.enabled)).toBe(true);
  });

  it('keep quick changes in a row, each made on top of the last', async () => {
    await Promise.all([
      updateRules((r) => withRuleEnabled(r, 'every-page:dark-mode', true)),
      updateRules((r) => withRuleAdded(r, 'video', 'stop-autoplay')),
      updateRules((r) => withRuleOnSite(r, 'every-page:dark-mode', 'a.test', false)),
      updateRules((r) => withRuleRemoved(r, 'article:reader-view')),
    ]);
    expect((await getSettings()).rules).toEqual([
      { kind: 'every-page', action: 'dark-mode', enabled: true, except: ['a.test'] },
      { kind: 'recipe', action: 'recipe-view', enabled: false, except: [] },
      { kind: 'every-page', action: 'hide-popups', enabled: false, except: [] },
      { kind: 'video', action: 'stop-autoplay', enabled: true, except: [] },
    ]);
  });

  it('keep no rules once they are all removed', async () => {
    await updateRules(() => []);
    expect((await getSettings()).rules).toEqual([]);
  });

  it('drop rules Alter can’t apply, and a rule stored twice', async () => {
    store[SETTINGS_KEY] = {
      ...DEFAULT_SETTINGS,
      rules: [
        { kind: 'every-page', action: 'dark-mode', enabled: true, except: [] },
        { kind: 'every-page', action: 'dark-mode', enabled: false, except: [] },
        { kind: 'every-page', action: 'retired', enabled: true, except: [] },
        { kind: 'video', action: 'recipe-view', enabled: true, except: [] },
      ],
    };
    expect((await getSettings()).rules).toEqual([{ kind: 'every-page', action: 'dark-mode', enabled: true, except: [] }]);
  });
});

describe('cleanDefaults', () => {
  it('caps how many there are and how long each is', () => {
    const many = Array.from({ length: MAX_DEFAULTS + 3 }, (_, i) => `Request ${i}`);
    expect(cleanDefaults(many)).toHaveLength(MAX_DEFAULTS);
    expect(cleanDefaults(['x'.repeat(500)])[0]).toHaveLength(200);
  });
});

describe('modelName', () => {
  it('shortens Claude model ids, with or without a date, including ones Alter no longer offers', () => {
    expect(modelName('claude-haiku-5-5')).toBe('Haiku 5.5');
    expect(modelName('claude-sonnet-5-5-20260815')).toBe('Sonnet 5.5');
    expect(modelName('claude-opus-5-5')).toBe('Opus 5.5');
    expect(modelName('some-other-model')).toBe('some-other-model');
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storageKey } from '../../src/lib/patches';
import { syncRegistration } from '../../src/lib/registration';
import { SETTINGS_KEY } from '../../src/lib/settings';

let store: Record<string, unknown>;
let origins: string[];
let registered: Map<string, chrome.scripting.RegisteredContentScript>;

const patch = (hostname: string) => ({ id: hostname, hostname, enabled: true });
const matchesOf = (id: string) => registered.get(id)?.matches ?? null;

beforeEach(() => {
  store = { [storageKey('b.test')]: [patch('b.test')] };
  origins = ['*://a.test/*', '*://b.test/*'];
  registered = new Map();
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (key: string | null) => structuredClone(key === null ? store : key in store ? { [key]: store[key] } : {}),
      },
    },
    permissions: {
      getAll: async () => ({ origins }),
      // Access to every site covers each one.
      contains: async ({ origins: [origin] }: { origins: string[] }) => origins.includes(origin!) || origins.includes('*://*/*'),
    },
    scripting: {
      getRegisteredContentScripts: async ({ ids }: { ids: string[] }) => ids.flatMap((id) => (registered.has(id) ? [registered.get(id)!] : [])),
      registerContentScripts: async (scripts: chrome.scripting.RegisteredContentScript[]) => scripts.forEach((s) => registered.set(s.id, s)),
      updateContentScripts: async (scripts: chrome.scripting.RegisteredContentScript[]) => scripts.forEach((s) => registered.set(s.id, s)),
      unregisterContentScripts: async ({ ids }: { ids: string[] }) => ids.forEach((id) => registered.delete(id)),
    },
  });
});

describe('syncRegistration', () => {
  it('requires explicit opt-in and unregisters response capture on opt-out', async () => {
    await syncRegistration();
    expect(matchesOf('alter-page-data')).toBeNull();
    store[SETTINGS_KEY] = { captureSiteData: true };
    await syncRegistration();
    expect(matchesOf('alter-page-data')).not.toBeNull();
    store[SETTINGS_KEY] = { captureSiteData: false };
    await syncRegistration();
    expect(matchesOf('alter-page-data')).toBeNull();
  });

  it('starts the page agent on sites with saved changes, and excludes sites with only a host grant', async () => {
    store[SETTINGS_KEY] = { captureSiteData: true };
    await syncRegistration();
    expect(matchesOf('alter-saved-patches')).toEqual(['*://b.test/*']);
    expect(matchesOf('alter-page-data')).toEqual(['*://b.test/*']);
  });

  it('starts the page agent on every site while a rule is on and Alter may, but keeps no more site data for it', async () => {
    store[SETTINGS_KEY] = { captureSiteData: true, rules: [{ kind: 'every-page', action: 'dark-mode', enabled: true, except: [] }] };
    origins = ['*://*/*', '*://a.test/*'];
    await syncRegistration();
    expect(matchesOf('alter-saved-patches')).toEqual(['*://*/*']);
    expect(matchesOf('alter-page-data')).toEqual(['*://b.test/*']);
  });

  it('doesn’t go everywhere for a rule without access to every site', async () => {
    store[SETTINGS_KEY] = { rules: [{ kind: 'every-page', action: 'dark-mode', enabled: true, except: [] }] };
    await syncRegistration();
    expect(matchesOf('alter-saved-patches')).toEqual(['*://b.test/*']);
  });

  it('goes back to sites with saved changes when the rules are turned off', async () => {
    origins = ['*://*/*'];
    store[SETTINGS_KEY] = { rules: [{ kind: 'every-page', action: 'dark-mode', enabled: true, except: [] }] };
    await syncRegistration();
    store[SETTINGS_KEY] = { rules: [{ kind: 'every-page', action: 'dark-mode', enabled: false, except: [] }] };
    await syncRegistration();
    expect(matchesOf('alter-saved-patches')).toEqual(['*://b.test/*']);
  });
});

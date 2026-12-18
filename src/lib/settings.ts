/** Non-secret preferences. Readable by content scripts, so never store the API key here. */

import { cleanRuleSettings, STARTER_RULES, type RuleSettings } from './rules';

/** Opus isn't offered: it costs far more and restyling a page doesn't need it. */
export const MODELS = [
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', hint: 'Recommended' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', hint: 'Smarter, up to 20x the cost' },
] as const;

export type ModelId = (typeof MODELS)[number]['id'];

/** How the panel looks. Plain is the default; the others dress it in cloth. */
export const LOOKS = [
  { id: 'plain', label: 'Plain' },
  { id: 'patchwork', label: 'Patchwork' },
  { id: 'selvedge', label: 'Selvedge' },
] as const;

export type Look = (typeof LOOKS)[number]['id'];

/**
 * A short name for a model that answered: "Sonnet 5.5" for "claude-sonnet-5-5", with or without
 * a date suffix, including models Alter no longer offers. Anything else is shown as given.
 */
export function modelName(model: string): string {
  const match = /^claude-([a-z]+)-(\d+)-(\d+)(?:-\d{8})?$/.exec(model);
  if (!match) return model;
  const [, family, major, minor] = match;
  return `${family!.charAt(0).toUpperCase()}${family!.slice(1)} ${major}.${minor}`;
}

/** The defaults a new install starts with; the user can edit or remove every one. */
export const STARTER_DEFAULTS = [
  'Create a dark mode',
  'Show just the article',
  'Make the text bigger',
  'Hide ads and pop-ups',
];

export const MAX_DEFAULTS = 8;
export const MAX_DEFAULT_LENGTH = 200;

/** Trimmed, without blanks or repeats (ignoring case), and within the limits. */
export function cleanDefaults(list: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const text = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_DEFAULT_LENGTH);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out.slice(0, MAX_DEFAULTS);
}

export interface Settings {
  model: ModelId;
  /** Stop sending requests to Anthropic once this month's spending reaches this many US dollars. Null for no limit. */
  monthlyLimit: number | null;
  /** Global kill switch: when true, no saved patch renders on any site. */
  paused: boolean;
  captureSiteData: boolean;
  look: Look;
  /** Requests the user makes on many sites, offered in one click on every site. */
  defaults: string[];
  /** The user's rules: built-in changes applied on every site, or every site of a kind (see rules.ts). */
  rules: RuleSettings;
}

export const DEFAULT_SETTINGS: Settings = {
  model: 'claude-haiku-5-5',
  monthlyLimit: null,
  paused: false,
  captureSiteData: false,
  look: 'plain',
  defaults: STARTER_DEFAULTS,
  rules: STARTER_RULES,
};

export const SETTINGS_KEY = 'settings';

export async function getSettings(): Promise<Settings> {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  const stored = (result[SETTINGS_KEY] as Partial<Settings> | undefined) ?? {};
  // Only the settings Alter still has: an older version also stored a model on the user's computer.
  const { monthlyLimit = DEFAULT_SETTINGS.monthlyLimit, paused = DEFAULT_SETTINGS.paused } = stored;
  // A model Alter no longer offers (Opus) falls back to the default.
  const model = MODELS.some((m) => m.id === stored.model) ? stored.model! : DEFAULT_SETTINGS.model;
  const look = LOOKS.some((l) => l.id === stored.look) ? stored.look! : DEFAULT_SETTINGS.look;
  // Never set means a new install (or one from before defaults), which starts with the suggested ones.
  const defaults =
    Array.isArray(stored.defaults) && stored.defaults.every((d) => typeof d === 'string')
      ? cleanDefaults(stored.defaults)
      : DEFAULT_SETTINGS.defaults;
  return { captureSiteData: stored.captureSiteData === true, model, monthlyLimit, paused, look, defaults, rules: cleanRuleSettings(stored.rules) };
}

export async function updateSettings(changes: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...changes };
  next.defaults = cleanDefaults(next.defaults);
  next.rules = cleanRuleSettings(next.rules);
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

let ruleWrites: Promise<unknown> = Promise.resolve();

/** Change the rules from what's stored now, one change at a time, so quick toggles can't undo each other. */
export function updateRules(change: (rules: RuleSettings) => RuleSettings): Promise<Settings> {
  const run = ruleWrites.then(async () => updateSettings({ rules: change((await getSettings()).rules) }));
  ruleWrites = run.catch(() => undefined);
  return run;
}

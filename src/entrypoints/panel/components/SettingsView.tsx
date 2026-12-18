import { useEffect, useRef, useState } from 'react';
import { formatCost } from '../../../agent/pricing';
import { plural } from '../../../lib/format';
import { deleteAllPatches, type SiteSummary } from '../../../lib/patches';
import { clearApiKey, getApiKey } from '../../../lib/secrets';
import {
  ACTIONS,
  actionsFor,
  ALL_SITES,
  action as actionInfo,
  PAGE_KINDS,
  ruleId,
  ruleTitle,
  withRuleAdded,
  withRuleEnabled,
  withRuleOnSite,
  withRuleRemoved,
  type ActionId,
  type PageKindId,
  type Rule,
  type RuleSettings,
} from '../../../lib/rules';
import { LOOKS, MAX_DEFAULT_LENGTH, MAX_DEFAULTS, MODELS, STARTER_DEFAULTS, updateRules, updateSettings, type Settings } from '../../../lib/settings';
import { RELEASES_PAGE } from '../../../lib/updates';
import { useAllSitesAccess, useSiteSummaries, useSpend, useToggleShortcut } from '../hooks';
import { ApiKeyForm } from './ApiKeyForm';
import { CheckIcon, ChevronIcon, CloseIcon, ExternalIcon } from './icons';
import { openExtensionDetails } from './ScriptSetup';
import { Toggle } from './Toggle';

export function SettingsView({
  settings,
  scriptsAvailable,
  update,
  focusDefaults = false,
  onKeyChanged,
}: {
  settings: Settings;
  scriptsAvailable: boolean | null;
  /** A newer release's version, when one is out. */
  update: string | null;
  /** Opened to edit the defaults: scroll to them and get ready to add one. */
  focusDefaults?: boolean;
  onKeyChanged: () => void;
}) {
  const [keyHint, setKeyHint] = useState<string | null | undefined>(undefined);

  const loadKey = () => void getApiKey().then((key) => setKeyHint(key ? `••••${key.slice(-4)}` : null));
  useEffect(loadKey, []);

  return (
    <div className="settings">
      <section className="settings-section">
        <h3>AI model</h3>
            <div className="radio-list" role="radiogroup" aria-label="Claude model">
              {MODELS.map((model) => (
                <label key={model.id} className={`radio ${settings.model === model.id ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="model"
                    checked={settings.model === model.id}
                    onChange={() => void updateSettings({ model: model.id })}
                  />
                  <span className="radio-label">{model.label}</span>
                  <span className="radio-hint">{model.hint}</span>
                </label>
              ))}
            </div>
            <div className="settings-subsection">
              <p className="field-label">Anthropic API key</p>
              {keyHint ? (
                <div className="key-saved">
                  <span>
                    Key saved <code>{keyHint}</code>
                  </span>
                  <button
                    className="button secondary danger small"
                    type="button"
                    onClick={async () => {
                      await clearApiKey();
                      loadKey();
                      onKeyChanged();
                    }}
                  >
                    Remove
                  </button>
                </div>
              ) : (
                keyHint === null && (
                  <ApiKeyForm
                    model={settings.model}
                    onSaved={() => {
                      loadKey();
                      onKeyChanged();
                    }}
                  />
                )
              )}
              <p className="muted">Stored only in this browser profile and sent only to Anthropic.</p>
            </div>
      </section>

      <DefaultsSection defaults={settings.defaults} focus={focusDefaults} />

      <RulesSection rules={settings.rules} />

      <UsageSection limit={settings.monthlyLimit} />

      <section className="settings-section">
        <div className="setting-row">
          <div>
            <h3>Scripts</h3>
            <p className="muted">
              Lets Alter run scripts you approve, for changes CSS can't make. Chrome requires turning on “Allow User
              Scripts” for Alter once.
            </p>
          </div>
          {scriptsAvailable ? (
            <span className="status-on">
              <CheckIcon size={12} /> On
            </span>
          ) : (
            <button className="button secondary small" type="button" onClick={openExtensionDetails}>
              Turn on
            </button>
          )}
        </div>
      </section>

      <section className="settings-section">
        <div className="setting-row">
          <div>
            <h3>Pause all changes</h3>
            <p className="muted">Turns off every saved change on every site until you resume.</p>
          </div>
          <Toggle checked={settings.paused} label="Pause all changes" onChange={(paused) => void updateSettings({ paused })} />
        </div>
      </section>

      <SitesSection />

      <ShortcutSection />

      <section className="settings-section">
        <h3>Privacy</h3>
        <p className="muted">
          AI requests go directly to Anthropic with your conversation, the page origin and path, page content, and any images
          you attach. The page outline skips form values and filters email addresses and long numbers. URLs, page data,
          and images can still reveal private information. Preview screenshots are checked locally.
          {' '}<a href="https://alterextension.com/privacy/" target="_blank" rel="noreferrer">Privacy policy</a>
        </p>
        <div className="setting-row">
          <strong>Use site data</strong>
          <Toggle checked={settings.captureSiteData} label="Use site data"
            onChange={(captureSiteData) => void updateSettings({ captureSiteData })} />
        </div>
        <p className="muted">
          Let changes use details a site loads but doesn’t display. Alter copies JSON in the tab when you open Alter
          and on sites with saved changes. This can include private data. AI requests can send
          summaries and excerpts to Anthropic. Reload open tabs after changing this setting to reset capture.
        </p>
        <p className="muted">
          When a change converts prices, Alter downloads the European Central Bank's exchange rates through frankfurter.dev,
          at most twice a day. That request asks only for the rates and carries nothing about your pages.
        </p>
        {!import.meta.env.ALTER_STORE && (
          <p className="muted">Daily GitHub release checks contain no information about your pages.</p>
        )}
      </section>

      <VersionSection update={update} />

      <section className="settings-section">
        <h3>Look</h3>
        <div className="radio-list" role="radiogroup" aria-label="Look">
          {LOOKS.map((look) => (
            <label key={look.id} className={`radio ${settings.look === look.id ? 'selected' : ''}`}>
              <input type="radio" name="look" checked={settings.look === look.id} onChange={() => void updateSettings({ look: look.id })} />
              <span className="radio-label">{look.label}</span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}

/** The installed version, and where to get a newer one: copies installed from GitHub don't update themselves. */
function VersionSection({ update }: { update: string | null }) {
  if (import.meta.env.ALTER_STORE) {
    return (
      <section className="settings-section version-section" data-testid="version">
        <h3>Version {chrome.runtime.getManifest().version}</h3>
        <p className="muted">Chrome updates Alter automatically.</p>
      </section>
    );
  }
  return (
    <section className="settings-section version-section" data-testid="version">
      <div className="setting-row">
        <div>
          <h3>Version {chrome.runtime.getManifest().version}</h3>
          <p className="muted">{update ? `Version ${update} is out.` : 'Alter checks for a newer version once a day.'}</p>
        </div>
        <a className={`button ${update ? 'primary' : 'secondary'} small`} href={RELEASES_PAGE} target="_blank" rel="noreferrer">
          {update ? 'Download' : 'Releases'} <ExternalIcon size={12} />
        </a>
      </div>
    </section>
  );
}

/** Every site with saved changes, so they can be found and cleared without visiting each one. */
function SitesSection() {
  const sites = useSiteSummaries();
  if (!sites) return null;
  return (
    <section className="settings-section">
      <h3>Sites you've changed</h3>
      {sites.length === 0 ? (
        <p className="muted">Nothing saved yet. Changes you save show up here.</p>
      ) : (
        <ul className="site-list">
          {sites.map((site) => (
            <SiteRow key={site.hostname} site={site} />
          ))}
        </ul>
      )}
    </section>
  );
}

function SiteRow({ site }: { site: SiteSummary }) {
  const [confirming, setConfirming] = useState(false);
  // Asking twice is enough of a safeguard; the question goes away on its own.
  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(timer);
  }, [confirming]);

  return (
    <li className="site-row" data-testid="site-row">
      <span className="site-name">{site.hostname}</span>
      <span className="site-count">
        {plural(site.total, 'change')}
        {site.enabled < site.total && ` · ${site.enabled} on`}
      </span>
      <button
        className={`button secondary small ${confirming ? 'danger' : ''}`}
        type="button"
        onClick={() => (confirming ? void deleteAllPatches(site.hostname) : setConfirming(true))}
        aria-label={confirming ? `Confirm removing every change on ${site.hostname}` : `Remove every change on ${site.hostname}`}
      >
        {confirming ? 'Remove all?' : 'Remove'}
      </button>
    </li>
  );
}

function ShortcutSection() {
  const shortcut = useToggleShortcut();
  return (
    <section className="settings-section">
      <div className="setting-row">
        <div>
          <h3>Keyboard shortcut</h3>
          <p className="muted">
            {shortcut ? (
              <>
                <kbd>{shortcut}</kbd> opens and closes Alter on any page.
              </>
            ) : (
              'Set a shortcut to open and close Alter from the keyboard.'
            )}
          </p>
        </div>
        <button
          className="button secondary small"
          type="button"
          onClick={() => void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })}
        >
          Change <ExternalIcon size={12} />
        </button>
      </div>
    </section>
  );
}

/** What the user's key has spent through Alter this month, and an optional limit. */
function UsageSection({ limit }: { limit: number | null }) {
  const spend = useSpend();
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? (limit === null ? '' : limit.toFixed(2));

  // Saved when the field loses focus or on Enter; an empty field means no limit.
  const commit = () => {
    if (draft === null) return;
    const amount = Number.parseFloat(draft.replace(/[$,\s]/g, ''));
    void updateSettings({ monthlyLimit: draft.trim() === '' || !(amount > 0) ? null : Math.round(amount * 100) / 100 });
    setDraft(null);
  };

  const share = spend && limit ? Math.min(1, spend.cost / limit) : 0;
  return (
    <section className="settings-section">
      <h3>Usage this month</h3>
      {spend && (
        <p className="usage-summary" data-testid="usage-summary">
          <span className="usage-amount">{formatCost(spend.cost)}</span>
          <span className="muted">
            {plural(spend.requests, 'request')}
            {limit !== null && ` · ${formatCost(limit)} limit`}
          </span>
        </p>
      )}
      {limit !== null && (
        <div className={`meter ${share >= 1 ? 'meter--full' : ''}`} role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={spend?.cost ?? 0} aria-label="Spent of monthly limit">
          <span style={{ width: `${share * 100}%` }} />
        </div>
      )}
      <label className="limit-field">
        <span>Monthly limit</span>
        <span className="money-input">
          <span aria-hidden="true">$</span>
          <input
            className="input"
            inputMode="decimal"
            placeholder="No limit"
            value={value}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            aria-label="Monthly limit in US dollars"
          />
        </span>
      </label>
      <p className="muted">
        Worked out from each response&apos;s token usage at Anthropic&apos;s prices, in this browser only. Your bill in the
        Anthropic Console is the final word.
      </p>
    </section>
  );
}

/** The user's rules for every site, or every site of a kind, each with the sites it's turned off on, and a way to add more. */
function RulesSection({ rules }: { rules: RuleSettings }) {
  const access = useAllSitesAccess();
  const anyOn = rules.some((r) => r.enabled);
  const requestAccess = () => chrome.permissions.request({ origins: [ALL_SITES] });

  // Asked first, while the click still counts as the user's: Chrome only asks in response to one.
  const withAccess = async (change: (current: RuleSettings) => RuleSettings) => {
    if (!access && !(await requestAccess())) return;
    await updateRules(change);
  };

  return (
    <section className="settings-section" data-testid="rules-settings">
      <h3>Rules for every site</h3>
      <p className="muted">
        Changes that apply on their own, on every site or every site of a kind. A change you save on a site comes first,
        and you can turn a rule off on any site from Alter’s panel there.
      </p>
      {rules.length > 0 && (
        <ul className="rule-list">
          {rules.map((rule) => (
            <RuleRow
              key={ruleId(rule)}
              rule={rule}
              onToggle={(on) => void (on ? withAccess : updateRules)((current) => withRuleEnabled(current, ruleId(rule), on))}
            />
          ))}
        </ul>
      )}
      <RuleBuilder rules={rules} onAdd={(kind, act) => void withAccess((current) => withRuleAdded(current, kind, act))} />
      {anyOn && access === false ? (
        <div className="rule-access" role="status">
          <span>Rules are on, but Alter no longer has access to every site, so they don’t apply.</span>
          <button className="button secondary small" type="button" onClick={() => void requestAccess()}>
            Allow
          </button>
        </div>
      ) : (
        <p className="muted">
          A rule needs access to every site to apply there, so Chrome asks once. On sites you haven’t changed, Alter only
          applies your rules: it doesn’t keep their data and sends nothing about them.
        </p>
      )}
    </section>
  );
}

function RuleRow({ rule, onToggle }: { rule: Rule; onToggle: (on: boolean) => void }) {
  const id = ruleId(rule);
  const title = ruleTitle(rule);
  return (
    <li className="rule-row" data-testid="rule-row">
      <div className="rule-text">
        <span className="rule-title">{title}</span>
        <span className="rule-description">{actionInfo(rule.action).description}</span>
        {rule.enabled && rule.except.length > 0 && (
          <span className="rule-except">
            <span>Off on</span>
            {rule.except.map((site) => (
              <button
                key={site}
                className="rule-except-site"
                type="button"
                onClick={() => void updateRules((current) => withRuleOnSite(current, id, site, true))}
                aria-label={`Turn ${title} back on on ${site}`}
                title="Turn back on here"
              >
                {site}
                <CloseIcon size={10} />
              </button>
            ))}
          </span>
        )}
      </div>
      <Toggle checked={rule.enabled} label={`${rule.enabled ? 'Turn off' : 'Turn on'} ${title}`} onChange={onToggle} />
      <button
        className="icon-button rule-remove"
        type="button"
        onClick={() => void updateRules((current) => withRuleRemoved(current, id))}
        aria-label={`Remove ${title}`}
        title="Remove"
      >
        <CloseIcon size={12} />
      </button>
    </li>
  );
}

/** "On [kind of page], [action]": a new rule from the kinds of page Alter knows and its built-in actions. */
function RuleBuilder({ rules, onAdd }: { rules: RuleSettings; onAdd: (kind: PageKindId, action: ActionId) => void }) {
  const [kind, setKind] = useState<PageKindId>('every-page');
  const taken = new Set(rules.filter((r) => r.kind === kind).map((r) => r.action));
  const available = actionsFor(kind).filter((a) => !taken.has(a.id));
  const [picked, setPicked] = useState<ActionId | null>(null);
  // Keep the pick when it still fits the kind of page; otherwise the first one that does.
  const chosen = available.find((a) => a.id === picked) ?? available[0] ?? null;

  return (
    <form
      className="rule-add"
      data-testid="rule-builder"
      onSubmit={(event) => {
        event.preventDefault();
        if (chosen) onAdd(kind, chosen.id);
      }}
    >
      <span className="rule-add-on">On</span>
      <Select label="Kind of page" value={kind} onChange={(value) => setKind(value as PageKindId)}>
        {PAGE_KINDS.map((k) => (
          <option key={k.id} value={k.id}>
            {k.label}
          </option>
        ))}
      </Select>
      <Select label="Action" value={chosen?.id ?? ''} disabled={!chosen} onChange={(value) => setPicked(value as ActionId)}>
        {chosen ? (
          ACTIONS.filter((a) => available.includes(a)).map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))
        ) : (
          <option value="">All added</option>
        )}
      </Select>
      <button className="button secondary small" type="submit" disabled={!chosen}>
        Add
      </button>
    </form>
  );
}

function Select({
  label,
  value,
  disabled = false,
  onChange,
  children,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <span className="select">
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {children}
      </select>
      <ChevronIcon size={12} className="select-chevron" />
    </span>
  );
}

/** The user's own requests for every site: offered in one click when Alter opens, and above the message box. */
function DefaultsSection({ defaults, focus }: { defaults: string[]; focus: boolean }) {
  const section = useRef<HTMLElement>(null);
  const addField = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState('');
  const full = defaults.length >= MAX_DEFAULTS;

  useEffect(() => {
    if (!focus) return;
    section.current?.scrollIntoView({ block: 'start' });
    addField.current?.focus({ preventScroll: true });
  }, [focus]);

  const save = (next: string[]) => void updateSettings({ defaults: next });
  const add = () => {
    if (!draft.trim() || full) return;
    save([...defaults, draft]);
    setDraft('');
  };

  return (
    <section className="settings-section" ref={section} data-testid="defaults-settings">
      <h3>Your defaults</h3>
      <p className="muted">Requests you make on many sites. They're one click away whenever you open Alter, on every site.</p>
      {defaults.length > 0 && (
        <ul className="default-list">
          {defaults.map((text, index) => (
            <DefaultRow
              key={text}
              text={text}
              onChange={(value) => save(defaults.map((d, i) => (i === index ? value : d)).filter((d) => d.trim()))}
              onRemove={() => save(defaults.filter((_, i) => i !== index))}
            />
          ))}
        </ul>
      )}
      <form
        className="default-add"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <input
          ref={addField}
          className="input"
          value={draft}
          maxLength={MAX_DEFAULT_LENGTH}
          disabled={full}
          placeholder={full ? `Up to ${MAX_DEFAULTS} defaults` : 'Add one, like “Use a serif font”'}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="New default"
        />
        <button className="button secondary small" type="submit" disabled={full || !draft.trim()}>
          Add
        </button>
      </form>
      {defaults.length === 0 && (
        <button className="button ghost small default-restore" type="button" onClick={() => save(STARTER_DEFAULTS)}>
          Use the suggested ones
        </button>
      )}
    </section>
  );
}

/** One default, edited in place: saved on Enter or when the field loses focus, and removed if emptied. */
function DefaultRow({ text, onChange, onRemove }: { text: string; onChange: (value: string) => void; onRemove: () => void }) {
  const [draft, setDraft] = useState(text);
  const commit = () => {
    if (draft.trim() !== text) onChange(draft);
  };
  return (
    <li className="default-row" data-testid="default-row">
      <input
        className="default-input"
        value={draft}
        maxLength={MAX_DEFAULT_LENGTH}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape' && draft !== text) {
            // Undo the edit rather than tucking the panel away.
            e.preventDefault();
            setDraft(text);
          }
        }}
        aria-label={`Edit “${text}”`}
      />
      <button className="icon-button default-remove" type="button" onClick={onRemove} aria-label={`Remove “${text}”`} title="Remove">
        <CloseIcon size={12} />
      </button>
    </li>
  );
}

import { useEffect, useState, type ReactNode } from 'react';
import { askPageIfPresent } from '../../../lib/page-client';
import type { PageSummary } from '../../../lib/messages';
import type { Patch } from '../../../lib/patches';
import { builtInPresetsFor, notYetAdded, sitePresetsFor, type Preset } from '../../../lib/presets';
import type { ModelId } from '../../../lib/settings';
import { useToggleShortcut } from '../hooks';
import { ApiKeyForm } from './ApiKeyForm';
import { CropIcon, ExternalIcon } from './icons';
import { PresetList } from './PresetList';

/** How long to wait for the page before giving up on suggestions that fit it. */
const SUMMARY_TIMEOUT_MS = 800;

const CONSOLE_KEYS_URL = 'https://console.anthropic.com/settings/keys';

/** What the page in the tab looks like, or undefined while it's being looked at (null if it couldn't be). */
function usePageSummary(tabId: number): PageSummary | null | undefined {
  const [state, setState] = useState<{ tabId: number; summary: PageSummary | null } | null>(null);
  useEffect(() => {
    let done = false;
    const finish = (summary: PageSummary | null) => {
      if (done) return;
      done = true;
      setState({ tabId, summary });
    };
    const timer = setTimeout(() => finish(null), SUMMARY_TIMEOUT_MS);
    void askPageIfPresent(tabId, { type: 'alter:summary' }).then(finish);
    return () => {
      done = true;
      clearTimeout(timer);
    };
  }, [tabId]);
  return state?.tabId === tabId ? state.summary : undefined;
}

function SiteHeading({ hostname }: { hostname: string }) {
  return (
    <>
      <svg className="cut-line" viewBox="0 0 344 40" aria-hidden="true" fill="none" stroke="currentColor">
        <path d="M0 27C60 27 92 7 141 18S208 36 253 22M309 18H344" strokeDasharray="5 5" />
        <g transform="translate(254 2) rotate(-6 28 18)">
          <ellipse cx="10" cy="9" rx="9" ry="6" strokeWidth="2.5" />
          <ellipse cx="12" cy="28" rx="7" ry="6" strokeWidth="2.5" />
          <path fill="currentColor" d="M16 11L60 25Q51 28 29 20L16 14ZM16 24L60 10Q55 15 31 20L18 26Z" />
          <circle cx="30" cy="18" r="2" fill="var(--bg)" />
        </g>
      </svg>
      <h2>What should <span>{hostname}</span> look like?</h2>
    </>
  );
}

export function EmptyState({
  tabId,
  hostname,
  saved,
  defaults,
  model,
  localOnly,
  hasKey,
  onPick,
  onAddPreset,
  onEditDefaults,
  onKeySaved,
}: {
  tabId: number;
  hostname: string;
  /** The changes saved on this site, so presets already added aren't offered again. */
  saved: Patch[];
  /** The user's own requests for every site, from Settings. */
  defaults: string[];
  model: ModelId;
  /** Without a key, only what needs no model is offered: presets and the built-in views. */
  localOnly: boolean;
  hasKey: boolean;
  onPick: (text: string) => void;
  onAddPreset: (preset: Preset) => Promise<void>;
  onEditDefaults: () => void;
  onKeySaved: () => void;
}) {
  const site = sitePresetsFor(hostname);
  const sitePresets = site ? notYetAdded(site.presets, saved) : [];
  const shortcut = useToggleShortcut();

  const presets = sitePresets.length > 0 && (
    <section className="suggestions" aria-labelledby="presets-label" data-testid="presets">
      <p className="section-label" id="presets-label">
        Ready-made for {site!.site}
      </p>
      <PresetList presets={sitePresets} onAdd={onAddPreset} />
    </section>
  );

  if (localOnly || !hasKey) return <WithoutKey {...{ localOnly, tabId, hostname, saved, model, presets, onAddPreset, onKeySaved }} />;

  return (
    <div className="empty">
      <SiteHeading hostname={hostname} />
      <p className="empty-lead">Describe a change below, or start from one of these.</p>

      {presets}

      <section className="suggestions" aria-labelledby="defaults-label" data-testid="defaults">
        <div className="suggestions-header">
          <p className="section-label" id="defaults-label">
            Your defaults
          </p>
          <button className="button ghost small" type="button" onClick={onEditDefaults}>
            {defaults.length ? 'Edit' : 'Add'}
          </button>
        </div>
        {defaults.length ? (
          <DefaultChips items={defaults} onPick={onPick} />
        ) : (
          <p className="suggestions-empty">Requests you make on many sites, ready in one click on every site.</p>
        )}
      </section>

      <ul className="tips">
        <li>
          <CropIcon size={13} /> Point at part of the page to show what you mean
        </li>
        {shortcut && (
          <li>
            <kbd>{shortcut}</kbd> Open or close Alter on any page
          </li>
        )}
      </ul>
    </div>
  );
}

/** Without a key, only what needs no model: the site's presets and the built-in views that fit the page. */
function WithoutKey({
  localOnly,
  tabId,
  hostname,
  saved,
  model,
  presets,
  onAddPreset,
  onKeySaved,
}: {
  tabId: number;
  hostname: string;
  saved: Patch[];
  model: ModelId;
  presets: ReactNode;
  localOnly: boolean;
  onAddPreset: (preset: Preset) => Promise<void>;
  onKeySaved: () => void;
}) {
  const summary = usePageSummary(tabId);
  const builtIns = summary ? notYetAdded(builtInPresetsFor(summary), saved) : [];
  return (
    <div className="empty">
      <SiteHeading hostname={hostname} />
      <p className="empty-lead">Add a ready-made change. It applies right away and stays every time you visit.</p>
      {presets}
      {builtIns.length > 0 && (
        <section className="suggestions suggestions--page" aria-labelledby="built-in-label" data-testid="built-in-presets">
          <p className="section-label" id="built-in-label">
            For this page
          </p>
          <PresetList presets={builtIns} onAdd={onAddPreset} />
        </section>
      )}
      {!localOnly && <section className="key-card" aria-labelledby="key-card-label" data-testid="key-card">
        <p className="section-label" id="key-card-label">
          Describe your own changes
        </p>
        <p>
          Use your own Anthropic key for custom changes.{' '}
          <a href={CONSOLE_KEYS_URL} target="_blank" rel="noreferrer">
            Create a key <ExternalIcon size={11} />
          </a>
        </p>
        <ApiKeyForm model={model} onSaved={onKeySaved} />
      </section>}
    </div>
  );
}

/** The user's defaults, as chips: each one sends its request, like typing it in. */
function DefaultChips({ items, onPick }: { items: string[]; onPick: (text: string) => void }) {
  return (
    <ul className="default-chips">
      {items.map((s) => (
        <li key={s}>
          <button className="default-chip" type="button" onClick={() => onPick(s)} title={s}>
            {s}
          </button>
        </li>
      ))}
    </ul>
  );
}

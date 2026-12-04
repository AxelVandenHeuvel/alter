import { useEffect, useState } from 'react';
import { askPageIfPresent } from '../../../lib/page-client';
import type { PageSummary } from '../../../lib/messages';
import { useToggleShortcut } from '../hooks';
import { suggestionsFor } from '../suggestions';
import { ArrowRightIcon, CropIcon } from './icons';

/** How long to wait for the page before giving up on suggestions that fit it. */
const SUMMARY_TIMEOUT_MS = 800;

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

export function EmptyState({
  tabId,
  hostname,
  defaults,
  onPick,
  onEditDefaults,
}: {
  tabId: number;
  hostname: string;
  /** The user's own requests for every site, from Settings. */
  defaults: string[];
  onPick: (text: string) => void;
  onEditDefaults: () => void;
}) {
  const summary = usePageSummary(tabId);
  const forPage = summary === undefined ? [] : suggestionsFor(summary, defaults);
  const shortcut = useToggleShortcut();
  return (
    <div className="empty">
      <h2>What should {hostname} look like?</h2>
      <p className="empty-lead">Describe a change to preview it on the page. Save it to keep it every time you visit.</p>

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
          <SuggestionList items={defaults} onPick={onPick} />
        ) : (
          <p className="suggestions-empty">Requests you make on many sites, ready in one click on every site.</p>
        )}
      </section>

      {forPage.length > 0 && (
        <section className="suggestions suggestions--page" aria-labelledby="page-suggestions-label" data-testid="page-suggestions">
          <p className="section-label" id="page-suggestions-label">
            For this page
          </p>
          <SuggestionList items={forPage} onPick={onPick} />
        </section>
      )}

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

function SuggestionList({ items, onPick }: { items: string[]; onPick: (text: string) => void }) {
  return (
    <ul>
      {items.map((s) => (
        <li key={s}>
          <button className="suggestion" type="button" onClick={() => onPick(s)}>
            <span>{s}</span>
            <ArrowRightIcon size={14} className="suggestion-arrow" />
          </button>
        </li>
      ))}
    </ul>
  );
}

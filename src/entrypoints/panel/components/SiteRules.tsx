import { useState } from 'react';
import type { HealthStatus } from '../../../lib/health-status';
import { ruleId, rulesExceptedOn, ruleTitle, withRuleOnSite, type Rule, type RuleSettings } from '../../../lib/rules';
import { updateRules } from '../../../lib/settings';
import type { PageHealthState } from '../health';
import { ChevronIcon } from './icons';
import { HealthLine } from './HealthLine';
import { Toggle } from './Toggle';

function ruleStatus(rule: Rule, excepted: boolean, paused: boolean, health: PageHealthState | null): HealthStatus {
  const state = health?.rules[ruleId(rule)];
  if (excepted) return { tone: 'off', text: 'Turned off on this site', details: [] };
  if (paused) return { tone: 'off', text: 'Paused', details: [] };
  if (state === 'waiting') return { tone: 'idle', text: 'Opening once the page has loaded', details: [] };
  if (state === 'already-dark') return { tone: 'idle', text: 'Not needed: this site is dark already', details: [] };
  const view = rule.action === 'reader-view' || rule.action === 'recipe-view';
  if (view && health?.focus.state === 'closed') return { tone: 'idle', text: 'Closed on this page', details: [] };
  return { tone: 'ok', text: 'On', details: [] };
}

/**
 * The user's rules at work on this page, each with a switch for this site alone. Rules turned off
 * here stay listed, so they can be turned back on; rules that don't fit the page aren't shown.
 */
export function SiteRules({
  hostname,
  rules,
  paused,
  health,
}: {
  hostname: string;
  rules: RuleSettings;
  paused: boolean;
  health: PageHealthState | null;
}) {
  const [open, setOpen] = useState(true);
  // A rule turned back on here takes a moment to show up in the page's report; keep its row meanwhile.
  const [turnedBackOn, setTurnedBackOn] = useState<ReadonlySet<string>>(new Set());
  const excepted = new Set(rulesExceptedOn(rules, hostname).map(ruleId));
  const shown = rules.filter((r) => {
    const id = ruleId(r);
    return r.enabled && (excepted.has(id) || health?.rules[id] !== undefined || turnedBackOn.has(id));
  });
  if (shown.length === 0) return null;
  const on = shown.filter((r) => !excepted.has(ruleId(r))).length;

  return (
    <section className="saved site-rules" data-testid="site-rules">
      <button className="saved-header" type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <ChevronIcon size={12} className={`chevron ${open ? 'open' : ''}`} />
        <span>Your rules on this page</span>
        <span className="count">{paused ? 'paused' : `${on}/${shown.length} on`}</span>
      </button>
      {open && (
        <ul className="saved-list">
          {shown.map((rule) => {
            const id = ruleId(rule);
            const title = ruleTitle(rule);
            const off = excepted.has(id);
            return (
              <li key={id} className={`saved-row ${off ? 'off' : ''}`} data-testid="site-rule">
                <div className="saved-main">
                  <span className="saved-title rule-site-title">
                    <span className="saved-text">
                      <span className="saved-name">{title}</span>
                      <HealthLine status={ruleStatus(rule, off, paused, health)} />
                    </span>
                  </span>
                  <Toggle
                    checked={!off}
                    label={`${off ? 'Turn on' : 'Turn off'} ${title} on ${hostname}`}
                    onChange={(value) => {
                      if (value) setTurnedBackOn((ids) => new Set(ids).add(id));
                      void updateRules((current) => withRuleOnSite(current, id, hostname, value));
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

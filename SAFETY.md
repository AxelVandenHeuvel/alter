# Alter safety decisions

This log describes the source tree.
The original GitHub 0.3.1 release and the earlier Chrome Web Store draft predate the new AI page protections.
Check the actual package before describing its safeguards to users.

## Existing safeguards recorded on 2026-12-19

### Keep local customization independent of Claude

Ready-made changes and local views work without an API key.
Request site access as needed and make all-site permission a separate choice for rules.
Avoid the broad tabs and unlimitedStorage permissions.
See [the manifest configuration](wxt.config.ts) and [the panel](src/entrypoints/panel/App.tsx).

### Make data sharing explicit

A user supplies an Anthropic key and acknowledges the disclosure before verifying a new key.
This step does not retroactively prompt users with a stored key.
[Key storage](src/lib/secrets.ts) uses extension-origin IndexedDB to keep the key away from content scripts.
Alter does not separately encrypt it, so protecting the local browser profile still matters.
Verification and model requests go directly to Anthropic without an Alter backend or analytics.
Users pay for requests and can set a monthly spending limit checked before model turns.

Claude may receive conversation history, relevant saved changes, page content, inspection results and attached images.
The page summary omits credentials, query strings and fragments from the address.
The outline skips form values and filters email addresses and long numbers.
Names, paths, images, other page text and tool results can still expose private information.
Automatic preview comparisons use local screenshots, while images the user selects or pastes can go to Claude.
Removing local data cannot recall sent requests.
See [the prompt](src/agent/prompt.ts) and [privacy disclosures](docs/privacy/index.html).

### Limit copying of site data

Use site data defaults to off because JSON responses can include information the page never displays.
Opting in enables temporary copies when opening Alter and on page load for sites with saved changes.
Rules alone do not opt a site in.
Reload open pages after changing this setting.
The model can receive summaries and request excerpts where permitted.
[Capture](src/content/page-data.ts) skips restricted hosts.
A restricted route on an otherwise ordinary host does not disable every local capture or previously registered script on that host.

### Constrain generated changes

Treat page instructions as untrusted and reject requests for automated engagement, bypassing access restrictions and bulk harvesting.
[CSS validation](src/lib/css-safety.ts) rejects remote resources and unsafe constructs before preview.
[Script validation](src/lib/js-safety.ts) restricts navigation, simulated interactions, form submission, storage and dynamic execution.
Show code for review and require approval before a script preview or one-time action.
Saving a preview is a separate choice that can cause future runs on the host.
Use Chrome userScripts with a restrictive content security policy and stop scripts when a password field is in use.
Block saved scripts on recognized sensitive hosts, including government and administrative consoles.
These controls reduce risk without guaranteeing safe generated code or store approval.
See [script registration](src/lib/userscripts.ts) and [release review](STORE.md).

### Minimize unrelated network traffic

Currency conversion can fetch rates from Frankfurter.
Manual builds check GitHub for updates.
Neither request needs the current page content.

## 2026-12-19 - Restrict AI requests on sensitive pages

Earlier script restrictions still allowed a style request to send private page content to Anthropic.
The following protections apply even when the user only wants to change colors.

- Block page AI without an override on recognized banking, payment, investment, healthcare, authentication and password-manager pages.
- Block requests on any page where Alter detects a visible, focused or populated password field.
- Warn on recognized email and messaging pages and require explicit permission for the current URL.
  Turning AI off, closing the panel or changing the URL clears that choice.
  Minimizing keeps the panel open.
  A conversation switch that leaves the URL unchanged may share the same permission.
- Keep local changes available without requesting permission to use AI.
  Allowing AI on a messaging page does not enable new script proposals or one-time scripts there.
- Check the page before taking an AI snapshot and recheck the live document, URL and password state before each model turn.
  Stop if the live check fails.
  Start a fresh model session when moving between different URLs involving a warned page.
  Requests already sent cannot be withdrawn.

[Classification](src/lib/sensitive.ts) uses local hostname and route rules without sending browsing activity to another service.
Unknown providers, embedded forms and private content on ordinary pages can escape detection.
Broad matches can also block harmless pages.
Avoid asking Claude to work on confidential content even if no warning appears.

Verify with [classification tests](tests/unit/sensitive.test.ts), [agent tests](tests/unit/agent.test.ts) and [browser tests](tests/e2e/sensitive.spec.ts).
Use mock pages and a fake provider for sensitive scenarios.

## Future updates

Append a dated entry with the decision, reason, affected data, enforcement points, limitations and verification.
Identify any earlier decision it replaces and whether existing installations need a migration.
Review [the publishing checklist](STORE.md) and user-facing disclosures before release.

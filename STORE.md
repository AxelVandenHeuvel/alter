# Chrome Web Store review notes

## Single purpose

Alter lets people customize how websites look and read in their own browser.
Users can select built-in changes or describe a change, preview it, and save it for later visits.

## Build and distribution

Run `npm run check`, `npm run test:e2e`, then `npm run zip:store`.
Use only the resulting `.output/alter-store-<version>.zip` for store review.
The store build omits GitHub release checks and relies on Chrome for updates.
The ordinary `npm run zip` still produces the manual GitHub release.

## Permission audit

| Permission | Current use | Source |
| --- | --- | --- |
| activeTab | Open the panel after a user gesture and capture the visible tab for selections and preview checks. | src/lib/launcher.ts, src/entrypoints/panel/attachments.ts |
| storage | Keep site changes, settings, spending and per-tab conversations in Chrome. | src/lib/patches.ts, src/lib/tab-session.ts |
| unlimitedStorage | Allows large local change libraries and protects extension storage from eviction. Verify necessity before submission. | wxt.config.ts, src/lib/secrets.ts |
| scripting | Inject the page agent and register saved changes and rules for future visits. | src/lib/page-client.ts, src/lib/registration.ts |
| tabs | Read tab URLs and track matching tabs for site changes and toolbar badges. Check whether existing host grants cover all uses. | src/entrypoints/background.ts, src/lib/launcher.ts |
| userScripts | Preview user-approved scripts, run approved one-time actions and replay saved scripts on matching sites. | src/lib/userscripts.ts |
| contextMenus | Let users open Alter from the page context menu. | src/lib/launcher.ts |
| webNavigation | Clear per-document conversations and previews on top-level navigation, including same-site reloads. | src/entrypoints/background.ts |
| Optional HTTP and HTTPS hosts | Request individual sites for persistent access and all sites for cross-site rules. | src/entrypoints/panel/App.tsx, src/entrypoints/panel/components/SettingsView.tsx |

## Privacy disclosures

Link to [Alter’s policy](https://alterextension.com/privacy/).
Disclose the Anthropic key as authentication information and page URLs as browsing activity.
Explain that website content, screenshots, prompts, and excerpts of site-loaded data can contain personal information and communications.
Describe local storage separately from transmission to Anthropic.
Check the live dashboard categories against the final build and the [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies).

## Reviewer steps

1. With no key, open a Wikipedia article, enable reader view, reload, then disable the change.
2. With an Anthropic API key, ask for a wider article column, preview the result, and discard it.
3. On a Wikipedia article, ask to download the article as Markdown.
   Review the generated script and decline it to confirm it does not run.
   Repeat with Allow User Scripts enabled and approve to test the download.

## Before submission

- Check the privacy URL and homepage over HTTPS and verify the extension link from Settings.
- Resolve the minimum-permission questions above with a fresh install and optional host grants, since automated browser tests pre-grant hosts.
- Explain the generated JavaScript flow explicitly in reviewer notes.
  Anthropic returns code in response to a user request.
  Alter checks the code and requires approval before running it through chrome.userScripts.
  Saved scripts can run again without another prompt.
  The [Manifest V3 requirements](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements) allow remote execution through the User Scripts API only within its documented purpose.
  Approval of this use case remains subject to review.
- Prepare a limited reviewer access method for paid AI features and keep credentials out of the repository and package.
- Attach final screenshots, a store icon and promotional artwork, and disclose the separate Anthropic usage costs.
